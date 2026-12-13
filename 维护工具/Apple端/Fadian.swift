import SwiftUI
@preconcurrency import WebKit
#if os(macOS)
import AppKit
#else
import UIKit
#endif

@main struct FadianNotes: App {
    var body: some Scene {
        WindowGroup {
            ReaderView()
            #if os(macOS)
                .frame(minWidth: 760, minHeight: 540)
            #endif
        }
        #if os(macOS)
        .commands { CommandGroup(replacing: .newItem) {} }
        #endif
    }
}

// Only the five packaged documents are part of the application origin.
final class Pages: NSObject, WKURLSchemeHandler {
    static let names: Set<String> = ["index.html", "法典笔记.html", "法典笔记-civil-code.html", "法典笔记-criminal-law.html", "法典笔记-cyber-law.html", "法典笔记-legislation-law.html"]
    static func local(_ url: URL) -> Bool {
        url.scheme == "fadian" && url.host == "localhost" && names.contains(url.lastPathComponent)
            && url.path == "/" + url.lastPathComponent && url.port == nil && url.user == nil && url.password == nil
    }
    static func read(_ url: URL) throws -> Data {
        let name = url.lastPathComponent == "法典笔记.html" ? "index.html" : url.lastPathComponent
        guard local(url), let file = Bundle.main.url(forResource: name, withExtension: nil, subdirectory: "Books")
        else { throw URLError(.fileDoesNotExist) }
        return try Data(contentsOf: file, options: .mappedIfSafe)
    }
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        do {
            guard let url = task.request.url else { throw URLError(.badURL) }
            let data = try Self.read(url)
            task.didReceive(URLResponse(url: url, mimeType: "text/html", expectedContentLength: data.count, textEncodingName: "utf-8"))
            task.didReceive(data)
            task.didFinish()
        } catch { task.didFailWithError(error) }
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

@MainActor final class Reader: NSObject, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    private weak var view: WKWebView?
    func build() -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(Pages(), forURLScheme: "fadian")
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "notes")
        let js = #"""
        (() => {
          const send=(op,value,name="")=>window.webkit.messageHandlers.notes.postMessage({op,value,name});
          window.FadianApple={shareText:text=>send('share',text)};
          window.FadianShell={
            edition:'Apple 离线版',localService:false,
            saveBytes:(name,value)=>send('bytes',value,name),saveText:(name,value)=>send('text',value,name),
            copyText:value=>send('copy',value)
          };
          // WebKit versions differ in Fetch support for application-defined URL schemes.
          window.fetch=(arg,init)=>{
            const url=new URL(arg.url||arg,location.href);
            if(url.protocol==='fadian:'&&url.hostname==='localhost'&&url.pathname.endsWith('.html'))
              return send('book',url.href).then(s=>new Response(s,{headers:{'Content-Type':'text/html;charset=utf-8'}}));
            return Promise.reject(new Error('此版本仅访问离线法典。'));
          };
        })();
        """#
        config.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let web = WKWebView(frame: .zero, configuration: config)
        web.uiDelegate = self
        web.navigationDelegate = self
        web.allowsBackForwardNavigationGestures = true
        view = web
        web.load(URLRequest(url: URL(string: "fadian://localhost/index.html")!))
        return web
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url=action.request.url else { decisionHandler(.cancel); return }
        if Pages.local(url), action.targetFrame?.isMainFrame == true { decisionHandler(.allow); return }
        decisionHandler(.cancel)
        let feedback = url.scheme == "mailto" && url.absoluteString.split(separator:"?").first == "mailto:codesnote@163.com"
        if action.navigationType == .linkActivated && (feedback || ["https","http"].contains(url.scheme ?? "")) {
            #if os(macOS)
            NSWorkspace.shared.open(url)
            #else
            UIApplication.shared.open(url)
            #endif
        }
    }
    private func dialog(_ text: String, cancel: Bool, done: @escaping (Bool)->Void) {
        #if os(macOS)
        let panel=NSAlert()
        panel.messageText="法典笔记"
        panel.informativeText=text
        panel.addButton(withTitle:"确定")
        if cancel { panel.addButton(withTitle:"取消") }
        done(panel.runModal() == .alertFirstButtonReturn)
        #else
        guard let host=presenter else { done(false);return }
        let panel=UIAlertController(title:"法典笔记",message:text,preferredStyle:.alert)
        if cancel {panel.addAction(UIAlertAction(title:"取消",style:.cancel){_ in done(false)})}
        panel.addAction(UIAlertAction(title:"确定",style:.default){_ in done(true)})
        host.present(panel,animated:true)
        #endif
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool)->Void) {
        dialog(message,cancel:true,done:completionHandler)
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ()->Void) {
        dialog(message,cancel:false){_ in completionHandler()}
    }
    #if os(macOS)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?)->Void) {
        let panel=NSOpenPanel()
        panel.allowsMultipleSelection=parameters.allowsMultipleSelection
        panel.canChooseDirectories=false
        completionHandler(panel.runModal() == .OK ? panel.urls : nil)
    }
    #else
    private var presenter: UIViewController? {
        var host=view?.window?.rootViewController
        while let layer=host?.presentedViewController {host=layer}
        return host
    }
    private func share(_ item: Any, cleanup: URL?, reply: @escaping (Any?,String?)->Void) {
        guard let host=presenter,let web=view else {
            if let cleanup {try? FileManager.default.removeItem(at:cleanup)}
            reply(nil,"暂时无法打开分享菜单");return
        }
        let sheet=UIActivityViewController(activityItems:[item],applicationActivities:nil)
        sheet.popoverPresentationController?.sourceView=web
        sheet.popoverPresentationController?.sourceRect=CGRect(x:web.bounds.midX,y:web.bounds.midY,width:1,height:1)
        sheet.completionWithItemsHandler={_,ok,_,err in
            if let cleanup {try? FileManager.default.removeItem(at:cleanup)}
            if let err {reply(nil,err.localizedDescription)} else {reply(ok ? "已交给所选应用" : "已取消",nil)}
        }
        host.present(sheet,animated:true)
    }
    #endif
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?,String?)->Void) {
        guard message.frameInfo.isMainFrame, let web=view, let address=web.url, Pages.local(address),
              let body=message.body as? [String:String],let op=body["op"],let payload=body["value"] else {reply(nil,"请求无效");return}
        do {
            switch op {
            case "book":
                guard let url=URL(string:payload) else {throw URLError(.badURL)}
                reply(String(decoding:try Pages.read(url),as:UTF8.self),nil)
            case "copy":
                #if os(macOS)
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(payload,forType:.string)
                #else
                UIPasteboard.general.string=payload
                #endif
                reply("已复制",nil)
            case "share":
                #if os(macOS)
                NSSharingServicePicker(items:[payload]).show(relativeTo:web.visibleRect,of:web,preferredEdge:.minY)
                reply("请选择应用",nil)
                #else
                share(payload,cleanup:nil,reply:reply)
                #endif
            case "bytes","text":
                guard let name=body["name"],name==(name as NSString).lastPathComponent,!name.hasPrefix("."),name.utf8.count<=250,
                      ["pdf","docx","json","md","txt"].contains((name as NSString).pathExtension.lowercased()),
                      let data:Data = op=="bytes" ? Data(base64Encoded:payload) : payload.data(using:.utf8)
                else {reply(nil,"文件名或内容无效");return}
                #if os(macOS)
                let panel=NSSavePanel()
                panel.nameFieldStringValue=name
                guard panel.runModal() == .OK, let url=panel.url else {reply("已取消",nil);return}
                try data.write(to:url,options:.atomic)
                reply("已保存",nil)
                #else
                let folder=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString,isDirectory:true)
                try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
                let url=folder.appendingPathComponent(name)
                do {try data.write(to:url,options:[.atomic,.completeFileProtection])}
                catch {try? FileManager.default.removeItem(at:folder);throw error}
                share(url,cleanup:folder,reply:reply)
                #endif
            default:reply(nil,"不支持的操作")
            }
        } catch {reply(nil,error.localizedDescription)}
    }
}

#if os(macOS)
struct ReaderView: NSViewRepresentable {
    func makeCoordinator()->Reader {Reader()}
    func makeNSView(context: Context)->WKWebView {context.coordinator.build()}
    func updateNSView(_ view: WKWebView, context: Context) {}
}
#else
struct ReaderView: UIViewRepresentable {
    func makeCoordinator()->Reader {Reader()}
    func makeUIView(context: Context)->WKWebView {context.coordinator.build()}
    func updateUIView(_ view: WKWebView, context: Context) {}
}
#endif

