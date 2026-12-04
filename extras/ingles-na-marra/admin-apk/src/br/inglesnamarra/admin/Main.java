package br.inglesnamarra.admin;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.JsPromptResult;
import android.webkit.JsResult;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import br.inglesnamarra.upd.Updater;
import android.webkit.JavascriptInterface;
import android.widget.EditText;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.ContentValues;
import android.content.ContentResolver;
import android.media.MediaScannerConnection;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;

/* Painel admin do Idiomas na Marra: WebView carregando assets/admin.html (sessão Supabase fica no localStorage). */
public class Main extends Activity {
    WebView w;
    Updater upd; // auto-atualização: APK novo (diálogo + instalador) e conteúdo web novo sem APK (upd-src/)

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 21) getWindow().setStatusBarColor(Color.parseColor("#d9600a"));
        w = new WebView(this);
        w.setBackgroundColor(Color.parseColor("#fff8ec"));
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true); s.setAllowUniversalAccessFromFileURLs(true);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false); // gerador do comercial toca o vídeo base/áudio sem toque extra
        try { CookieManager.getInstance().setAcceptCookie(true); } catch (Exception e) { }
        upd = new Updater(this, "admin");
        w.addJavascriptInterface(upd.bridge(), "AndroidUpdate");
        w.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, String url) { return upd.intercept(url); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return upd.intercept(r.getUrl().toString()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url.startsWith("file:")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { }
                return true;
            }
        });
        // confirm()/prompt()/alert() do painel viram diálogos nativos
        w.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsAlert(WebView v, String url, String msg, final JsResult r) {
                new AlertDialog.Builder(Main.this).setMessage(msg).setCancelable(false)
                    .setPositiveButton("OK", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int i) { r.confirm(); } }).show();
                return true;
            }
            @Override public boolean onJsConfirm(WebView v, String url, String msg, final JsResult r) {
                new AlertDialog.Builder(Main.this).setMessage(msg).setCancelable(false)
                    .setPositiveButton("Sim", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int i) { r.confirm(); } })
                    .setNegativeButton("Não", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int i) { r.cancel(); } }).show();
                return true;
            }
            @Override public boolean onJsPrompt(WebView v, String url, String msg, String def, final JsPromptResult r) {
                final EditText in = new EditText(Main.this);
                if (def != null) in.setText(def);
                new AlertDialog.Builder(Main.this).setMessage(msg).setView(in).setCancelable(false)
                    .setPositiveButton("OK", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int i) { r.confirm(in.getText().toString()); } })
                    .setNegativeButton("Cancelar", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int i) { r.cancel(); } }).show();
                return true;
            }
        });
        w.addJavascriptInterface(new Bridge(), "INMAndroid");
        setContentView(w);
        if (b != null) w.restoreState(b); else w.loadUrl("file:///android_asset/admin.html");
        upd.onCreate();
    }

    /* Ponte JS -> Android: copiar (navigator.clipboard falha em file://), abrir link fora e compartilhar. */
    class Bridge {
        @JavascriptInterface public boolean copy(final String t) {
            final boolean[] ok = { false };
            final java.util.concurrent.CountDownLatch done = new java.util.concurrent.CountDownLatch(1);
            runOnUiThread(new Runnable() { public void run() {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    cm.setPrimaryClip(ClipData.newPlainText("Idiomas na Marra", t));
                    ok[0] = true;
                } catch (Exception e) { }
                done.countDown();
            } });
            try { done.await(2, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException e) { }
            return ok[0];
        }
        @JavascriptInterface public void open(final String url) {
            runOnUiThread(new Runnable() { public void run() {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { }
            } });
        }
        @JavascriptInterface public void share(final String t) {
            runOnUiThread(new Runnable() { public void run() {
                try {
                    Intent i = new Intent(Intent.ACTION_SEND); i.setType("text/plain"); i.putExtra(Intent.EXTRA_TEXT, t);
                    startActivity(Intent.createChooser(i, "Convidar pelo…"));
                } catch (Exception e) { }
            } });
        }

        /* ---- arquivo do comercial: JS manda em pedaços base64 -> cache; depois salva em Filmes e/ou compartilha ---- */
        final HashMap<String, FileOutputStream> outs = new HashMap<String, FileOutputStream>();
        final HashMap<String, String[]> files = new HashMap<String, String[]>(); // id -> {nome, mime}
        @JavascriptInterface public String fileBegin(String name, String mime) {
            try {
                String safe = new File(name == null ? "comercial.mp4" : name).getName().replaceAll("[^A-Za-z0-9._-]", "_");
                File dir = VideoProvider.dir(Main.this); File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete(); // só guarda o último
                String id = "v" + System.currentTimeMillis();
                outs.put(id, new FileOutputStream(new File(dir, safe)));
                files.put(id, new String[] { safe, mime == null || mime.length() == 0 ? "video/mp4" : mime.split(";")[0] });
                return id;
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public boolean fileChunk(String id, String b64) {
            FileOutputStream o = outs.get(id); if (o == null) return false;
            try { o.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public String fileEnd(String id) {
            FileOutputStream o = outs.remove(id); String[] f = files.get(id);
            if (o == null || f == null) return "ERR: arquivo não iniciado";
            try { o.close(); } catch (Exception e) { return "ERR: " + e.getMessage(); }
            File src = new File(VideoProvider.dir(Main.this), f[0]);
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentResolver cr = getContentResolver(); ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, f[0]); v.put(MediaStore.MediaColumns.MIME_TYPE, f[1]);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/Idiomas na Marra");
                    v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    Uri u = cr.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
                    if (u == null) return "ERR: MediaStore recusou";
                    OutputStream os = cr.openOutputStream(u); copyStream(new FileInputStream(src), os);
                    v.clear(); v.put(MediaStore.MediaColumns.IS_PENDING, 0); cr.update(u, v, null, null);
                    return "Filmes/Idiomas na Marra/" + f[0];
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_MOVIES);
                    if (dir == null) dir = new File(getFilesDir(), "Movies");
                    dir.mkdirs(); File dst = new File(dir, f[0]);
                    copyStream(new FileInputStream(src), new FileOutputStream(dst));
                    try { MediaScannerConnection.scanFile(Main.this, new String[] { dst.getAbsolutePath() }, new String[] { f[1] }, null); } catch (Exception e) { }
                    return dst.getAbsolutePath();
                }
            } catch (Exception e) { return "ERR: " + e.getMessage(); }
        }
        @JavascriptInterface public void fileShare(String id) {
            final String[] f = files.get(id); if (f == null) return;
            runOnUiThread(new Runnable() { public void run() {
                try {
                    Uri u = VideoProvider.uri(f[0]);
                    Intent i = new Intent(Intent.ACTION_SEND); i.setType(f[1]); i.putExtra(Intent.EXTRA_STREAM, u);
                    i.setClipData(ClipData.newRawUri("comercial", u)); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(i, "Compartilhar o comercial…"));
                } catch (Exception e) { }
            } });
        }
    }
    static void copyStream(InputStream in, OutputStream out) throws java.io.IOException {
        try { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); }
        finally { try { in.close(); } catch (Exception e) { } out.close(); }
    }

    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); w.saveState(o); }
    @Override protected void onPause() { super.onPause(); w.onPause(); try { CookieManager.getInstance().flush(); } catch (Exception e) { } }
    @Override protected void onResume() { super.onResume(); w.onResume(); if (upd != null) upd.onResume(); }
    @Override public void onBackPressed() { if (w.canGoBack()) w.goBack(); else finish(); }
}
