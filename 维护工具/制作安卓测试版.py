#!/usr/bin/env python3
"""Package demo/法典笔记.html as an Android APK for the owner's own phone.

By default the APK embeds the debug edition, including the imported lecture notes,
so it is for self-testing only and must not be distributed. 维护工具/制作各终端版本.py
calls build() with the pure page, its own package name and a release key to make
the distributable 安卓版; that APK installs alongside the self-test one. Notes written on the phone stay
in the app's WebView storage; they are not synced with the computer. Use
「导出同步」 to save a JSON backup into the phone's Download folder, then merge it
on the computer.

Toolchain (about 450 MB, downloaded once into --tools): Temurin JDK 17,
Android build-tools 34 and the android-34 platform. No Android Studio needed.
The signing key is kept outside the project so that later builds install over
earlier ones without uninstalling (uninstalling would erase notes on the phone).
"""
import argparse
import datetime
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile

PROJECT = Path(__file__).resolve().parent.parent
PAGE = PROJECT / 'demo' / '法典笔记.html'
OUT = PROJECT / '手机版'
PACKAGE = 'cn.fadian.notes.selftest'
KEYSTORE = Path.home() / '.fadian' / 'android-selftest.keystore'
KEYPASS = 'fadian-selftest'
REPO = 'https://dl.google.com/android/repository/'
JDK = {
    ('Darwin', 'arm64'): 'mac/aarch64', ('Darwin', 'x86_64'): 'mac/x64',
    ('Linux', 'x86_64'): 'linux/x64', ('Linux', 'aarch64'): 'linux/aarch64',
}

MANIFEST = '''<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="@PACKAGE@"
    android:versionCode="@VERSION_CODE@" android:versionName="@VERSION_NAME@">
  <uses-sdk android:minSdkVersion="24" android:targetSdkVersion="34"/>
  <uses-permission android:name="android.permission.INTERNET"/>
  <application android:networkSecurityConfig="@xml/network_security_config" android:label="@LABEL@" android:icon="@mipmap/icon" android:allowBackup="false"
      android:theme="@android:style/Theme.Material.Light.NoActionBar" android:usesCleartextTraffic="false">
    <activity android:name=".MainActivity" android:exported="true"
        android:configChanges="orientation|screenSize|screenLayout|keyboardHidden|smallestScreenSize|uiMode"
        android:windowSoftInputMode="adjustResize">
      <intent-filter>
        <action android:name="android.intent.action.MAIN"/>
        <category android:name="android.intent.category.LAUNCHER"/>
      </intent-filter>
    </activity>
  </application>
</manifest>
'''

JAVA = '''package @PACKAGE@;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.webkit.MimeTypeMap;
import android.widget.Toast;
import java.util.Locale;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
  // A fixed https origin keeps localStorage stable between versions of the app.
  static final String HOST = "appassets.androidplatform.net";
  static final int PICK = 7, SAVE = 8;
  private byte[] pendingSave;
  private boolean local(Uri u) {
    return u != null && "https".equals(u.getScheme()) && HOST.equals(u.getAuthority());
  }
  private void notice(String message) {
    runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_LONG).show());
  }
  WebView web;
  MobileBridge mobile;
  ValueCallback<Uri[]> pending;

  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    getWindow().setStatusBarColor(Color.rgb(247, 246, 243));
    if (Build.VERSION.SDK_INT >= 23) getWindow().getDecorView().setSystemUiVisibility(android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
    web = new WebView(this);
    web.setBackgroundColor(Color.rgb(247, 246, 243));
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    // The system file picker returns content:// URIs. Keep file:// access disabled,
    // but allow reading the documents explicitly selected by the user.
    s.setAllowContentAccess(true);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Bridge(), "FadianAndroid");
    mobile = new MobileBridge(this, web);
    web.addJavascriptInterface(mobile, "FadianMobile");
    web.setWebViewClient(new WebViewClient() {
      @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap favicon) {
        mobile.navigating();
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (!local(u)) return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", null, null);
        // index.html is the default code; the other codes' pages (法典笔记-civil-code.html …) sit beside it.
        String path = u.getPath() == null || u.getPath().equals("/") ? "/index.html" : u.getPath();
        String name = path.substring(1);
        if (name.equals("pdf.min.mjs") || name.equals("pdf.worker.min.mjs")) {
          try { return new WebResourceResponse("application/javascript", "utf-8", getAssets().open(name)); }
          catch(Exception ignored) {}
        }
        if (!name.endsWith(".html") || name.contains("/")) return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
        try { return new WebResourceResponse("text/html", "utf-8", getAssets().open(name)); }
        catch (Exception e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null); }
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl();
        if (local(u)) return false;
        if (!r.isForMainFrame() || !r.hasGesture()) return true;
        if ("mailto".equals(u.getScheme()) && "mailto:codesnote@163.com".equals(u.toString().split("[?]", 2)[0])) {
          try { startActivity(new Intent(Intent.ACTION_SENDTO, u)); } catch (Exception ignored) {}
          return true;
        }
        if (!("https".equals(u.getScheme()) || "http".equals(u.getScheme()))) return true;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {}
        return true;
      }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
        if (pending != null) pending.onReceiveValue(null);
        pending = callback;
        // params.createIntent() turns accept=".pdf,.docx" into a MIME filter the file manager does not
        // understand, which greys out every file. Offer all files; the page checks the type itself.
        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType("*/*");
        try { startActivityForResult(Intent.createChooser(pick, "选择文件"), PICK); }
        catch (Exception e) { pending = null; return false; }
        return true;
      }
    });
    setContentView(web);
    if (saved != null) web.restoreState(saved);
    else web.loadUrl("https://" + HOST + "/index.html");
  }

  @Override protected void onDestroy() { if (mobile != null) mobile.destroy(); super.onDestroy(); }

  @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }

  @Override protected void onActivityResult(int request, int result, Intent data) {
    if (request == SAVE) {
      final byte[] bytes = pendingSave;
      pendingSave = null;
      final Uri uri = data == null ? null : data.getData();
      if (result != RESULT_OK || uri == null) { notice("已取消导出。"); return; }
      if (bytes == null) { notice("请重新导出。"); return; }
      new Thread(() -> {
        try (OutputStream out = getContentResolver().openOutputStream(uri, "w")) {
          if (out == null) throw new java.io.IOException();
          out.write(bytes);
        } catch (Exception e) { notice("未能写入文件，请重新导出。"); return; }
        notice("文件已保存。");
      }).start();
      return;
    }
    if (request != PICK || pending == null) { super.onActivityResult(request, result, data); return; }
    pending.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
    pending = null;
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("typeof androidBack==='function'&&androidBack()", new ValueCallback<String>() {
      @Override public void onReceiveValue(String value) { if (!"true".equals(value)) moveTaskToBack(true); }
    });
  }

  class Bridge {
    // Android chooses the recipient. No SDK or app-list query is needed.
    @JavascriptInterface public void shareText(final String text) {
      if (text == null || text.trim().isEmpty() || text.length() > 60000) {
        notice("请复制文字或导出文件后分享。");
        return;
      }
      runOnUiThread(() -> {
        if (isFinishing() || isDestroyed() || web.getUrl() == null || !local(Uri.parse(web.getUrl()))) return;
        Intent send = new Intent(Intent.ACTION_SEND);
        send.setType("text/plain");
        send.putExtra(Intent.EXTRA_TEXT, text);
        try { startActivity(Intent.createChooser(send, "分享笔记到")); }
        catch (Exception e) { notice("无法打开分享菜单，请复制文字。"); }
      });
    }
    @JavascriptInterface public String saveText(String name, String text, String type) {
      return write(name, text.getBytes(StandardCharsets.UTF_8), type == null ? "text/plain" : type.split(";")[0]);
    }
    // Attachments from the page's file library arrive as base64.
    @JavascriptInterface public String saveBytes(String name, String base64) {
      try {
        String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        String type = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
        if ("docx".equals(ext)) type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        if ("pdf".equals(ext)) type = "application/pdf";
        if ("md".equals(ext)) type = "text/markdown";
        return write(name, android.util.Base64.decode(base64, android.util.Base64.DEFAULT), type == null ? "application/octet-stream" : type);
      }
      catch (Exception e) { return "保存失败：" + e.getMessage(); }
    }
    String write(String supplied, byte[] bytes, String mime) {
      final String name = supplied.replace('/', '_').replace((char) 92, '_').trim();
      if (name.isEmpty() || name.equals(".") || name.equals("..")) return "文件名无效。";
      try {
        if (Build.VERSION.SDK_INT >= 29) {
          ContentValues values = new ContentValues();
          values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
          values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
          values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/法典笔记");
          values.put(MediaStore.MediaColumns.IS_PENDING, 1);
          Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
          if (uri == null) return "无法建立下载文件。";
          try {
            try (OutputStream out = getContentResolver().openOutputStream(uri)) {
              if (out == null) throw new java.io.IOException();
              out.write(bytes);
            }
            values.clear();
            values.put(MediaStore.MediaColumns.IS_PENDING, 0);
            if (getContentResolver().update(uri, values, null, null) < 1) throw new java.io.IOException();
          } catch (Exception error) {
            getContentResolver().delete(uri, null, null);
            throw error;
          }
          return "已保存到手机“下载/法典笔记”文件夹：" + name;
        }
        // Android 7–9: let the user choose a destination outside app storage.
        runOnUiThread(() -> {
          if (pendingSave != null) { notice("请先完成上一次导出。"); return; }
          pendingSave = bytes;
          Intent save = new Intent(Intent.ACTION_CREATE_DOCUMENT);
          save.addCategory(Intent.CATEGORY_OPENABLE);
          save.setType(mime);
          save.putExtra(Intent.EXTRA_TITLE, name);
          try { startActivityForResult(save, SAVE); }
          catch (Exception e) { pendingSave = null; notice("请先启用系统文件管理器。"); }
        });
        return "请选择保存位置。";
      } catch (Exception e) {
        return "保存失败：" + e.getMessage();
      }
    }
    @JavascriptInterface public void copyText(String text) {
      ClipboardManager c = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
      ClipData clip = ClipData.newPlainText("法典笔记", text);
      if (text.contains("Bearer ")) {
        android.os.PersistableBundle extras = new android.os.PersistableBundle();
        extras.putBoolean("android.content.extra.IS_SENSITIVE", true);
        clip.getDescription().setExtras(extras);
      }
      c.setPrimaryClip(clip);
    }
  }
}
'''

ICON = '''<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp"
    android:viewportWidth="108" android:viewportHeight="108">
  <path android:fillColor="#A33A2A" android:pathData="M18,18h72v72h-72z"/>
  <path android:fillColor="#F6F4EE" android:pathData="M30,40h48v6h-48zM30,56h48v6h-48zM30,72h32v6h-32zM30,24h20v8h-20z"/>
</vector>
'''


def run(*args, **kw):
    print('  $', ' '.join(str(a) for a in args[:3]), '…' if len(args) > 3 else '')
    subprocess.run([str(a) for a in args], check=True, **kw)


def fetch(url, target):
    print('下载', url)
    part = target.with_suffix(target.suffix + '.part')
    for _ in range(8):
        have = part.stat().st_size if part.exists() else 0
        request = urllib.request.Request(url, headers={'Range': f'bytes={have}-'} if have else {})
        try:
            with urllib.request.urlopen(request, timeout=120) as response, open(part, 'ab' if have else 'wb') as out:
                shutil.copyfileobj(response, out)
            part.rename(target)
            return
        except Exception as error:  # resume after dropped connections
            print('  中断，续传：', error)
    sys.exit(f'下载失败：{url}')


def toolchain(tools):
    tools.mkdir(parents=True, exist_ok=True)
    jdk = next(tools.glob('jdk/*/Contents/Home'), None) or next(tools.glob('jdk/*/bin/..'), None)
    if not jdk:
        key = (platform.system(), platform.machine())
        if key not in JDK:
            sys.exit('无法识别本机系统，请手动把 JDK 17 解压到 ' + str(tools / 'jdk'))
        archive = tools / 'jdk.tar.gz'
        fetch(f'https://api.adoptium.net/v3/binary/latest/17/ga/{JDK[key]}/jdk/hotspot/normal/eclipse', archive)
        (tools / 'jdk').mkdir(exist_ok=True)
        run('tar', 'xzf', archive, '-C', tools / 'jdk')
        archive.unlink()
        jdk = next(tools.glob('jdk/*/Contents/Home'), None) or next(tools.glob('jdk/*/bin/..'))
    host = {'Darwin': 'macosx', 'Linux': 'linux', 'Windows': 'windows'}[platform.system()]
    for name, zipname in [('bt', f'build-tools_r34-{host}.zip'), ('pf', 'platform-34-ext7_r03.zip')]:
        if not (tools / name).exists():
            archive = tools / zipname
            fetch(REPO + zipname, archive)
            with zipfile.ZipFile(archive) as z:
                z.extractall(tools / name)
            archive.unlink()
    bt = next((tools / 'bt').iterdir())
    for tool in bt.iterdir():  # zipfile does not keep the executable bit
        if tool.is_file():
            tool.chmod(tool.stat().st_mode | 0o111)
    return jdk.resolve(), bt, next((tools / 'pf').glob('*/android.jar'))


def append_dex(apk_path, dex_path):
    """Preserve AAPT's UTF-8 asset names when adding bytecode with Python's ZIP writer.

    AAPT can omit the UTF-8 flag. Appending with ZipFile then decodes Chinese names
    as CP437 and rewrites a corrupted directory; zipalign propagates those names.
    Rewrite the unsigned archive with explicit UTF-8 names before alignment/signing.
    """
    with zipfile.ZipFile(apk_path) as archive:
        entries = [(info, archive.read(info)) for info in archive.infolist()]
    with zipfile.ZipFile(apk_path, 'w') as archive:
        for info, content in entries:
            if not info.flag_bits & 0x800:
                try:
                    info.filename = info.filename.encode('cp437').decode('utf-8')
                except UnicodeError:
                    pass
            archive.writestr(info, content)
        archive.write(dex_path, 'classes.dex')


def android_version_code(utc_now, previous=26111218):
    # 1.0.0 used YYMMDDHH. Count whole seconds from 2020 UTC so builds in
    # the same hour remain distinct. Compare with the last published value.
    if utc_now.tzinfo is None:
        raise ValueError('请提供带时区的时间。')
    epoch = datetime.datetime(2020, 1, 1, tzinfo=datetime.timezone.utc)
    value = int((utc_now - epoch).total_seconds())
    if not 0 <= previous < value <= 2100000000:
        raise ValueError('安卓构建号未递增或超限，请核对系统时间和上一个已发布的版本号。')
    return value


def javac_bootclasspath(bt, android_jar):
    # android.jar's LambdaMetafactory lacks the compiler bootstrap method.
    # Put the SDK's compile-only stubs first. D8 desugars lambdas for API 24.
    stubs = bt / 'core-lambda-stubs.jar'
    if not stubs.is_file():
        raise FileNotFoundError('Android Build Tools 缺少 core-lambda-stubs.jar，请重新安装完整的构建工具。')
    return os.pathsep.join((str(stubs), str(android_jar)))


def android_assets(work, pages, source, package):
    import hashlib
    import json
    from pathlib import Path
    android = Path(__file__).resolve().parent/'android'
    scripts = Path(__file__).resolve().parent/'windows-app/mac-service'
    # Reuse the desktop tool definitions, without launching the desktop service.
    path = list(sys.path)
    try:
        sys.path[:0] = [str(PROJECT/'demo'), str(scripts)]
        import native_mcp
        assert len(native_mcp.TOOLS) == 11
        schemas = json.dumps(native_mcp.TOOLS, ensure_ascii=False).replace('<',r'\u003c')
    finally:
        sys.path[:] = path
    main = source.with_name('MobileBridge.java')
    main.write_text((android/'MobileBridge.java').read_text(encoding='utf-8').replace('@PACKAGE@',package), encoding='utf-8')
    assets = work/'assets'
    # Bundle a pinned copy of the offline PDF.js parser; never load a remote script.
    pdf = Path(os.environ.get('FADIAN_ANDROID_PDFJS', PROJECT/'node_modules/pdfjs-dist'))
    expected = {'legacy/build/pdf.min.mjs': '0d29c4871eff0b72f3896825f2673ddf7dfbccf815a7095a5d14f5aa68fab0e5', 'legacy/build/pdf.worker.min.mjs': '7fc442c268d107d656755252cf38c422a88e825b7f0caaac6a5f58364dff4179', 'LICENSE': '0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594'}
    for name, sha in expected.items():
        f = pdf/name
        if not f.is_file() or hashlib.sha256(f.read_bytes()).hexdigest() != sha:
            raise ValueError('请将 FADIAN_ANDROID_PDFJS 指向 pdfjs-dist 5.6.205 包目录。')
        shutil.copyfile(f, assets/('PDFJS-LICENSE.txt' if name=='LICENSE' else f.name))
    style = (android/'assistant.css').read_text(encoding='utf-8')
    code = (android/'assistant.js').read_text(encoding='utf-8').replace('/*MOBILE_TOOLS*/[]',schemas)
    assert '</script' not in code.lower() and '/*MOBILE_TOOLS*/' not in code
    marker = 'openFromAddress();\nif(!ui.renderedKey)render();'
    for f in pages:
        doc = Path(f).read_text(encoding='utf-8')
        if doc.count(marker)!=1 or 'const androidAI=' not in doc:
            raise ValueError('请先用当前源码重新生成五部法典页面。')
        doc = doc.replace('</head>', '<style>'+style+'</style></head>',1).replace(marker,code+'\n\n'+marker)
        (assets/Path(f).name).write_text(doc,encoding='utf-8')
    shutil.copyfile(assets/Path(pages[0]).name, assets/'index.html')
    (work/'res/xml').mkdir(exist_ok=True)
    (work/'res/xml/network_security_config.xml').write_text(
        '<network-security-config><base-config cleartextTrafficPermitted="false"/>'
        '<domain-config cleartextTrafficPermitted="true"><domain>127.0.0.1</domain><domain>localhost</domain>'
        '</domain-config></network-security-config>', encoding='utf-8')
    return main


def build(page, target, *, package, label, keystore, alias, password, icons=None, version_name=None, tools=None):
    """Build and sign one APK. icons is a folder holding android-foreground.png, android-background.png
    and android-legacy.png (维护工具/应用图标); without it the plain vector icon is used."""
    jdk, bt, android_jar = toolchain(tools or Path.home() / 'Library' / 'Caches' / 'fadian-android')
    env = {**os.environ, 'JAVA_HOME': str(jdk), 'PATH': f'{jdk}/bin:' + os.environ['PATH']}
    now = datetime.datetime.now()
    previous = max(26111218, int(os.environ.get('FADIAN_PREVIOUS_ANDROID_CODE', '26111218')))
    version_code = android_version_code(datetime.datetime.now(datetime.timezone.utc), previous)
    version_name = version_name or now.strftime('%Y%m%d-%H%M')
    print('Android versionCode', version_code, 'versionName', version_name)

    with tempfile.TemporaryDirectory(prefix='fadian-apk-') as temp:
        work = Path(temp)
        (work / 'res/mipmap-anydpi-v26').mkdir(parents=True)
        adaptive = ('<?xml version="1.0" encoding="utf-8"?><adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">'
                    '<background android:drawable="@{}"/><foreground android:drawable="@drawable/icon"/></adaptive-icon>')
        if icons:
            (work / 'res/drawable-xxxhdpi').mkdir(parents=True)  # 432 px = 108 dp at xxxhdpi
            shutil.copy(icons / 'android-foreground.png', work / 'res/drawable-xxxhdpi/icon.png')
            shutil.copy(icons / 'android-background.png', work / 'res/drawable-xxxhdpi/icon_bg.png')
            (work / 'res/mipmap-xxxhdpi').mkdir()
            shutil.copy(icons / 'android-legacy.png', work / 'res/mipmap-xxxhdpi/icon.png')
            (work / 'res/mipmap-anydpi-v26/icon.xml').write_text(adaptive.format('drawable/icon_bg'), encoding='utf-8')
        else:
            (work / 'res/drawable').mkdir()
            (work / 'res/drawable/icon.xml').write_text(ICON, encoding='utf-8')
            (work / 'res/mipmap-anydpi-v26/icon.xml').write_text(adaptive.format('android:color/white'), encoding='utf-8')
            (work / 'res/mipmap').mkdir()  # pre-26 devices fall back to the vector
            (work / 'res/mipmap/icon.xml').write_text(ICON, encoding='utf-8')
        manifest = work / 'AndroidManifest.xml'
        manifest.write_text(MANIFEST.replace('@PACKAGE@', package).replace('@LABEL@', label)
                            .replace('@VERSION_CODE@', str(version_code)).replace('@VERSION_NAME@', version_name), encoding='utf-8')
        source = work / 'src' / package.replace('.', '/') / 'MainActivity.java'
        source.parent.mkdir(parents=True)
        source.write_text(JAVA.replace('@PACKAGE@', package), encoding='utf-8')
        (work / 'assets').mkdir()
        # page is one page, or a list of every code's page (the first is the default): one app for all codes.
        pages = page if isinstance(page, (list, tuple)) else [page]
        bridge = android_assets(work, pages, source, package)

        print('编译资源与代码')
        run(bt / 'aapt2', 'compile', '--dir', work / 'res', '-o', work / 'res.zip')
        run(bt / 'aapt2', 'link', '-o', work / 'base.apk', '-I', android_jar, '--manifest', manifest,
            '-A', work / 'assets', work / 'res.zip', '--min-sdk-version', '24', '--target-sdk-version', '34')
        (work / 'classes').mkdir()
        run(jdk / 'bin/javac', '-encoding', 'UTF-8', '-source', '8', '-target', '8', '-nowarn', '-Xlint:-options',
            '-bootclasspath', javac_bootclasspath(bt, android_jar), '-d', work / 'classes', source, bridge, env=env)
        classes = [str(p) for p in (work / 'classes').rglob('*.class')]
        run(bt / 'd8', '--release', '--min-api', '24', '--lib', android_jar, '--output', work, *classes, env=env)
        append_dex(work / 'base.apk', work / 'classes.dex')
        run(bt / 'zipalign', '-f', '-p', '4', work / 'base.apk', work / 'aligned.apk')

        if not keystore.exists():
            if alias != 'selftest' or package != PACKAGE:
                raise RuntimeError('缺少原签名，不能为已发布的应用创建新密钥。')
            keystore.parent.mkdir(parents=True, exist_ok=True)
            run(jdk / 'bin/keytool', '-genkeypair', '-keystore', keystore, '-alias', alias, '-keyalg', 'RSA',
                '-keysize', '2048', '-validity', '10000', '-storepass', password, '-keypass', password,
                '-dname', 'CN=Fadian Self Test' if alias == 'selftest' else 'CN=Fadian Notes', env=env)
        target.parent.mkdir(parents=True, exist_ok=True)
        run(bt / 'apksigner', 'sign', '--ks', keystore, '--ks-pass', ('file:' + str(password) if isinstance(password, Path) else 'env:FADIAN_SIGN_PASS'), '--ks-key-alias', alias,
            '--out', target, work / 'aligned.apk', env=env if isinstance(password, Path) else {**env, 'FADIAN_SIGN_PASS': password})
        run(bt / 'apksigner', 'verify', target, env=env)
        idsig = target.with_name(target.name + '.idsig')
        if idsig.exists():
            idsig.unlink()
    return target


def main():
    parser = argparse.ArgumentParser(description='制作仅供自测的安卓版法典笔记')
    parser.add_argument('--tools', type=Path, default=Path.home() / 'Library' / 'Caches' / 'fadian-android',
                        help='JDK 与安卓构建工具的存放目录，首次运行时自动下载')
    args = parser.parse_args()
    if not PAGE.exists():
        sys.exit('找不到 demo/法典笔记.html，请先运行 python3 demo/build.py')
    name = datetime.datetime.now().strftime('%Y%m%d-%H%M')
    target = build(PAGE, OUT / f'法典笔记-安卓自测版-{name}.apk', package=PACKAGE, label='法典笔记（自测）',
                   keystore=KEYSTORE, alias='selftest', password=KEYPASS, version_name=name, tools=args.tools)
    print(f'完成：{target.relative_to(PROJECT)}（{target.stat().st_size / 1e6:.1f} MB）')
    print('此安装包含个人讲义笔记，仅供自己的手机测试，请勿外发。')


if __name__ == '__main__':
    main()
