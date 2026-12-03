package br.inglesnamarra.upd;
import android.app.Activity;
import android.webkit.WebResourceResponse;
/** Versão Google Play: NÃO baixa APK nem conteúdo. Atualizações só pela Play Store (política "Device and Network Abuse"). */
public class Updater {
    public Updater(Activity a, String kind) { }
    public WebResourceResponse intercept(String url) { return null; }
    public void onCreate() { }
    public void onResume() { }
    public Object bridge() { return null; }
}
