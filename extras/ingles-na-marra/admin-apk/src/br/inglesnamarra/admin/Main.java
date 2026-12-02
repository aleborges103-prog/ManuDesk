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
import android.widget.EditText;

/* Painel admin do Inglês na Marra: WebView carregando assets/admin.html (sessão Supabase fica no localStorage). */
public class Main extends Activity {
    WebView w;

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
        try { CookieManager.getInstance().setAcceptCookie(true); } catch (Exception e) { }
        w.setWebViewClient(new WebViewClient() {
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
        setContentView(w);
        if (b != null) w.restoreState(b); else w.loadUrl("file:///android_asset/admin.html");
    }

    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); w.saveState(o); }
    @Override protected void onPause() { super.onPause(); w.onPause(); try { CookieManager.getInstance().flush(); } catch (Exception e) { } }
    @Override protected void onResume() { super.onResume(); w.onResume(); }
    @Override public void onBackPressed() { if (w.canGoBack()) w.goBack(); else finish(); }
}
