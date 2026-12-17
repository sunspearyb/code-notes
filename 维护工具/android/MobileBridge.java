package @PACKAGE@;

import android.app.Activity;
import android.content.SharedPreferences;
import android.os.SystemClock;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;

/** The local page owns authorisation and review. The bridge only transports data.
 * Credentials stay in memory. There is no generic JS interface for HTTP, files or commands. */
final class MobileBridge {
    private final Activity activity;
    private final WebView web;
    private final SharedPreferences records;
    private final ExecutorService models = Executors.newFixedThreadPool(2);
    private final ThreadPoolExecutor clients = new ThreadPoolExecutor(0, 6, 20, TimeUnit.SECONDS, new SynchronousQueue<>());
    private final ConcurrentMap<Long,ArrayBlockingQueue<String>> replies = new ConcurrentHashMap<>();
    private final AtomicLong counter = new AtomicLong();
    private final Map<String,String[]> providers = new HashMap<>();
    private volatile int page;
    private volatile ServerSocket listener;
    private volatile String secret = "";
    private volatile long expiry;
    private static final int MAX = 1024*1024;
    private static final String LOOP = "127.0.0.1";

    MobileBridge(Activity a, WebView w) {
        activity = a;
        web = w;
        records = a.getSharedPreferences("assistant-v1", Activity.MODE_PRIVATE);
    }
    synchronized void navigating() {
        page++;
        stop();
        providers.clear();
    }
    void destroy() {
        navigating();
        models.shutdownNow();
        clients.shutdownNow();
    }

    // The preference name is per book. Never include keys in the record or a backup.
    @JavascriptInterface public String load(String book) {
        return records.getString(book, "");
    }
    @JavascriptInterface public boolean store(String book, String value) {
        if (book == null || book.length() > 180 || value == null || value.length() > 2500000) return false;
        return records.edit().putString(book, value).commit();
    }

    // Credentials are bound to a complete URL. No redirects or plain HTTP to other hosts.
    private static URL endpoint(String raw) throws Exception {
        URI u = new URI(raw);
        boolean loop = LOOP.equals(u.getHost()) || "localhost".equals(u.getHost());
        if (u.getHost()==null || u.getRawUserInfo()!=null || u.getRawFragment()!=null ||
            u.getRawQuery()!=null || !("https".equals(u.getScheme()) || (loop && "http".equals(u.getScheme()))))
            throw new IOException();
        return u.toURL();
    }
    @JavascriptInterface public synchronized boolean configure(String kind, String url, String key) {
        try {
            if (!("model".equals(kind)||"search".equals(kind))) return false;
            if (url.isEmpty()) {providers.remove(kind);return true;}
            endpoint(url);
            if (key.length()>4096 || key.indexOf('\r')>=0 || key.indexOf('\n')>=0) return false;
            providers.put(kind, new String[]{url,key});
            return true;
        } catch (Exception e) {return false;}
    }
    @JavascriptInterface public synchronized void request(int id, String kind, String payload) {
        final String[] provider = providers.get(kind);
        final int current = page;
        if (provider==null || payload.length()>MAX) {complete(current,id,false,"请先设置接口，或缩短材料。");return;}
        models.execute(()->{
            HttpURLConnection c=null;
            try {
                if (current!=page) return;
                c=(HttpURLConnection)endpoint(provider[0]).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(90000);
                c.setInstanceFollowRedirects(false);
                c.setUseCaches(false);
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type","application/json; charset=utf-8");
                if (!provider[1].isEmpty()) c.setRequestProperty("Authorization","Bearer "+provider[1]);
                byte[] data=payload.getBytes(StandardCharsets.UTF_8);
                c.setFixedLengthStreamingMode(data.length);
                try (OutputStream os=c.getOutputStream()){os.write(data);}
                int status=c.getResponseCode();
                if(status<200||status>299){
                    complete(current,id,false,"接口返回 HTTP "+status+"，请核对地址、密钥和模型名称。");return;
                }
                try (InputStream input=c.getInputStream()){
                    ByteArrayOutputStream output=new ByteArrayOutputStream();
                    byte[] buf=new byte[8192];int count;
                    while ((count=input.read(buf))!=-1){
                        if (output.size()+count>2*MAX) throw new IOException();
                        output.write(buf,0,count);
                    }
                    complete(current,id,true,output.toString("UTF-8"));
                }
            } catch(Exception e){complete(current,id,false,"请求未完成，请检查接口、网络和返回内容的大小。");}
            finally {if(c!=null)c.disconnect();}
        });
    }
    private void complete(int current,int id,boolean ok,String value){
        activity.runOnUiThread(()->{
            if (current==page) web.evaluateJavascript("window.fadianMobileResult("+id+","+ok+","+JSONObject.quote(value)+")",null);
        });
    }
    @JavascriptInterface public boolean active(){
        return listener!=null && SystemClock.elapsedRealtime()<expiry;
    }
    @JavascriptInterface public synchronized String start() {
        stop();
        try {
            byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);
            secret=Base64.encodeToString(bytes,Base64.URL_SAFE|Base64.NO_WRAP|Base64.NO_PADDING);
            ServerSocket s=new ServerSocket();
            s.setReuseAddress(true);
            try {s.bind(new InetSocketAddress(InetAddress.getByName(LOOP),18765),8);}
            catch(IOException e){s.close();throw e;}
            s.setSoTimeout(2000);
            listener=s;
            expiry=SystemClock.elapsedRealtime()+30*60*1000L;
            new Thread(()->accept(s),"Fadian-local-MCP").start();
            return secret;
        } catch(Exception e){stop();return "";}
    }
    @JavascriptInterface public synchronized void stop() {
        ServerSocket s=listener; listener=null; secret="";expiry=0;
        if (s!=null) try{s.close();}catch(IOException ignored){}
        for (ArrayBlockingQueue<String> q:replies.values()) q.offer("");
    }
    private void accept(ServerSocket s) {
        try {
            while (s==listener && active()){
                try {
                    Socket peer=s.accept();
                    try {clients.execute(()->handle(s,peer));}
                    catch(RejectedExecutionException e){peer.close();}
                } catch(SocketTimeoutException ignored){}
            }
        } catch(IOException ignored){}
        finally {synchronized(this){if(listener==s)stop();}}
    }
    @JavascriptInterface public void reply(String id, String result){
        try {
            ArrayBlockingQueue<String> q=replies.get(Long.parseLong(id));
            if(q!=null)q.offer(result);
        } catch(NumberFormatException ignored){}
    }
    private String rpc(ServerSocket s,String body) throws Exception {
        long id=counter.incrementAndGet();
        ArrayBlockingQueue<String> q=new ArrayBlockingQueue<>(1);
        replies.put(id,q);
        try{
            activity.runOnUiThread(()->{
                if(s==listener && active()) web.evaluateJavascript(
                    "window.fadianMobileRpc('"+id+"',"+JSONObject.quote(body)+")",null);
                else q.offer("");
            });
            return q.poll(16,TimeUnit.SECONDS);
        } finally { replies.remove(id); }
    }
    private static String line(InputStream in) throws IOException {
        StringBuilder out=new StringBuilder();
        for(int n=0;n<8192;n++){
            int b=in.read();
            if(b<0) throw new EOFException();
            if(b=='\r'){
                if(in.read()!='\n')throw new IOException();
                return out.toString();
            }
            if(b<32||b>126)throw new IOException();
            out.append((char)b);
        }
        throw new IOException();
    }
    private static void send(Socket socket,int code,String data) throws IOException {
        byte[] bytes=data.getBytes(StandardCharsets.UTF_8);
        String reason=code==200?"OK":code==202?"Accepted":code==401?"Unauthorized":code==403?"Forbidden":
                      code==405?"Method Not Allowed":code==503?"Service Unavailable":"Bad Request";
        String headers="HTTP/1.1 "+code+" "+reason+"\r\nConnection: close\r\nCache-Control: no-store\r\n"+
            (code==405?"Allow: POST\r\n":"")+(code==401?"WWW-Authenticate: Bearer\r\n":"")+
            "Content-Type: application/json; charset=utf-8\r\nContent-Length: "+bytes.length+"\r\n\r\n";
        OutputStream out=socket.getOutputStream();
        out.write(headers.getBytes(StandardCharsets.US_ASCII));out.write(bytes);out.flush();
    }
    // Stateless Streamable HTTP. Single, size-bounded JSON message per request; no event stream.
    private void handle(ServerSocket s,Socket peer) {
        try(Socket socket=peer) {
            socket.setSoTimeout(5000);
            InputStream in=new BufferedInputStream(socket.getInputStream());
            String request=line(in);
            Map<String,String> h=new HashMap<>();
            int total=0;
            while(true){
                String value=line(in);
                if(value.isEmpty())break;
                int split=value.indexOf(':');total+=value.length();
                if(split<1||total>32768||h.size()>64){send(socket,400,"");return;}
                String name=value.substring(0,split).trim().toLowerCase(Locale.ROOT);
                String previous=h.put(name,value.substring(split+1).trim());
                if(previous!=null && !name.equals("accept")){send(socket,400,"");return;}
            }
            if(!socket.getInetAddress().isLoopbackAddress() || h.containsKey("origin") ||
               !h.getOrDefault("host","").matches("(127\\.0\\.0\\.1|localhost)(:[0-9]{1,5})?")){
                send(socket,403,"");return;
            }
            String auth=h.getOrDefault("authorization","");
            if(s!=listener||!active()||!MessageDigest.isEqual(auth.getBytes(StandardCharsets.UTF_8),
                ("Bearer "+secret).getBytes(StandardCharsets.UTF_8))){send(socket,401,"");return;}
            if(!request.matches("POST /mcp HTTP/1\\.[01]")){send(socket,405,"");return;}
            if(h.containsKey("transfer-encoding") ||
               !h.getOrDefault("content-type","").split(";")[0].trim().equalsIgnoreCase("application/json")){
                send(socket,400,"");return;
            }
            int length=Integer.parseInt(h.getOrDefault("content-length","-1"));
            if(length<1||length>MAX){send(socket,400,"");return;}
            byte[] raw=new byte[length];
            new DataInputStream(in).readFully(raw);
            String result=rpc(s,new String(raw,StandardCharsets.UTF_8));
            if(result==null||s!=listener||!active())send(socket,503,"");
            else send(socket,result.isEmpty()?202:200,result);
        } catch(Exception ignored){/* Never log user content or credentials. */}
    }
}
