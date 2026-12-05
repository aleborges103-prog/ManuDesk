package br.inglesnamarra.app;
import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.Locale;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import br.inglesnamarra.upd.Updater;
import java.util.ArrayList;
import android.content.pm.ApplicationInfo;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.OnUserEarnedRewardListener;
import com.google.android.gms.ads.initialization.InitializationStatus;
import com.google.android.gms.ads.initialization.OnInitializationCompleteListener;
import com.google.android.gms.ads.rewarded.RewardItem;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

public class Main extends Activity {
    WebView w;
    Updater upd; // auto-atualização: APK novo (diálogo + instalador) e conteúdo web novo sem APK (upd-src/)
    SpeechRecognizer rec;
    TextToSpeech tts; boolean ttsOk = false;
    Handler ui = new Handler(Looper.getMainLooper());
    String pendingLang = null;
    static final int REQ_MIC = 42, REQ_NOTIF = 43, REQ_CAM_PERM = 44, REQ_FILE = 45, REQ_CAM = 46, REQ_MIC_WEB = 47, REQ_VID = 48;
    /* 2.9.5: chat com mídia: microfone da WebView (getUserMedia) e vídeo (câmera até 15 s ou galeria) */
    android.webkit.PermissionRequest micReq; boolean camForVideo = false; Uri vidUri;
    /* 2.7: foto de perfil (input file da WebView -> galeria ou câmera) */
    ValueCallback<Uri[]> fileCb; Uri camUri;
    boolean notifPending = false, pausedSinceAsk = false; // lembrete: esperando a resposta do diálogo de permissão
    /* ---- AdMob: anúncio premiado (rewarded). IDs: App ID no manifesto (admob.properties), bloco vem do painel ---- */
    static final String TEST_REWARDED = "ca-app-pub-3940256099942544/5224354917"; // ID de TESTE oficial do Google
    RewardedAd rewarded; String rewardedUnit = null; boolean adLoading = false, adShowWhenReady = false, adEarned = false, adsInit = false;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 21) getWindow().setStatusBarColor(Color.parseColor("#d9600a"));
        w = new WebView(this);
        w.setBackgroundColor(Color.parseColor("#fff8ec"));
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true); s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccessFromFileURLs(true); s.setAllowUniversalAccessFromFileURLs(true);
        s.setTextZoom(100);
        upd = new Updater(this, "app");
        if (!Flavor.PLAY) w.addJavascriptInterface(upd.bridge(), "AndroidUpdate"); // Play: sem auto-atualização
        else w.addJavascriptInterface(new PlayFlag(), "InmPlay");                   // Play: JS esconde compra por Pix
        w.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, String url) { return upd.intercept(url); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return upd.intercept(r.getUrl().toString()); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url.startsWith("file:")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { }
                return true;
            }
        });
        w.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                boolean cam = false, video = false;
                try { cam = p != null && p.isCaptureEnabled(); } catch (Throwable t) { }
                try { if (p != null && p.getAcceptTypes() != null) for (String a : p.getAcceptTypes()) if (a != null && a.contains("video")) video = true; } catch (Throwable t) { }
                if (video) { if (cam) startVideoCam(); else videoChooser(); }
                else if (cam) startCamera(); else photoChooser();
                return true;
            }
            /* 2.9.5: áudio do chat (getUserMedia). Só microfone; pede RECORD_AUDIO na hora se faltar. */
            @Override public void onPermissionRequest(final android.webkit.PermissionRequest r) {
                ui.post(new Runnable() { public void run() {
                    boolean audio = false;
                    for (String x : r.getResources()) if (android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(x)) audio = true;
                    if (!audio) { r.deny(); return; }
                    if (Build.VERSION.SDK_INT < 23 || checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        r.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE}); return;
                    }
                    if (micReq != null) { try { micReq.deny(); } catch (Throwable t) { } }
                    micReq = r; requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC_WEB);
                } });
            }
        });
        w.addJavascriptInterface(new PhotoBridge(), "AndroidPhoto");
        w.addJavascriptInterface(new AppBridge(), "AndroidApp");
        if (Build.VERSION.SDK_INT >= 33) {  // Android 13+ / voltar preditivo: o voltar vai pro JS (confirmação de saída)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                new android.window.OnBackInvokedCallback() { public void onBackInvoked() { handleBack(); } });
        }
        w.addJavascriptInterface(new Bridge(), "AndroidSpeech");
        w.addJavascriptInterface(new Ads(), "AndroidAds");
        w.addJavascriptInterface(new Remind(), "AndroidRemind");
        try { Reminder.schedule(this, false); } catch (Throwable t) { } // garante o alarme (some se o app for forçado a parar)
        try {
            new Thread(new Runnable() { public void run() {
                MobileAds.initialize(Main.this, new OnInitializationCompleteListener() {
                    public void onInitializationComplete(InitializationStatus st) { adsInit = true; }
                });
            } }).start();
        } catch (Throwable t) { }
        // voz pt-BR nativa, grave e rápida (robótica), pra falar nomes que não estão gravados
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            public void onInit(int st) {
                if (st != TextToSpeech.SUCCESS) return;
                int r = tts.setLanguage(new Locale("pt", "BR"));
                ttsOk = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
                tts.setPitch(0.55f); tts.setSpeechRate(1.1f);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    public void onStart(String id) { }
                    public void onDone(String id) { js("window.__tts&&__tts.done()"); }
                    public void onError(String id) { js("window.__tts&&__tts.done()"); }
                });
            }
        });
        if (Flavor.PLAY) setContentView(edgeToEdge()); else setContentView(w);
        if (b != null) w.restoreState(b); else w.loadUrl("file:///android_asset/index.html");
        upd.onCreate();
    }

    /* targetSdk 35+ força edge-to-edge: a WebView ficaria debaixo da barra de status/navegação e do teclado.
       Aqui: faixa laranja no lugar da barra de status + padding pras barras do sistema e o teclado (adjustResize não vale mais). */
    android.view.View edgeToEdge() {
        final android.widget.LinearLayout box = new android.widget.LinearLayout(this);
        box.setOrientation(android.widget.LinearLayout.VERTICAL);
        box.setBackgroundColor(Color.parseColor("#fff8ec"));
        final android.view.View bar = new android.view.View(this);
        bar.setBackgroundColor(Color.parseColor("#d9600a"));
        box.addView(bar, new android.widget.LinearLayout.LayoutParams(-1, 0));
        box.addView(w, new android.widget.LinearLayout.LayoutParams(-1, 0, 1f));
        if (Build.VERSION.SDK_INT < 30) return box; // até Android 10 a janela não é edge-to-edge: o sistema já desconta as barras
        box.setOnApplyWindowInsetsListener(new android.view.View.OnApplyWindowInsetsListener() {
            @SuppressWarnings("deprecation")
            public android.view.WindowInsets onApplyWindowInsets(android.view.View v, android.view.WindowInsets in) {
                android.widget.LinearLayout.LayoutParams lp = (android.widget.LinearLayout.LayoutParams) bar.getLayoutParams();
                lp.height = in.getSystemWindowInsetTop(); bar.setLayoutParams(lp);
                box.setPadding(in.getSystemWindowInsetLeft(), 0, in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
                return in;
            }
        });
        getWindow().setDecorFitsSystemWindows(false);
        return box;
    }

    class PlayFlag { @JavascriptInterface public String store() { return "play"; } }

    void js(final String code) { ui.post(new Runnable() { public void run() { w.evaluateJavascript(code, null); } }); }
    static String q(String s) {
        StringBuilder o = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') o.append('\\').append(c);
            else if (c < 0x20 || c == 0x2028 || c == 0x2029) o.append(String.format("\\u%04x", (int) c));
            else o.append(c);
        }
        return o.append('"').toString();
    }

    /* ponte JS -> reconhecimento de voz nativo (WebView não tem Web Speech API) */
    class Bridge {
        @JavascriptInterface public boolean available() { return SpeechRecognizer.isRecognitionAvailable(Main.this); }
        @JavascriptInterface public void start(final String lang) { ui.post(new Runnable() { public void run() { startListening(lang); } }); }
        @JavascriptInterface public void stop() { ui.post(new Runnable() { public void run() { if (rec != null) rec.stopListening(); } }); }
        @JavascriptInterface public void cancel() { ui.post(new Runnable() { public void run() { if (rec != null) rec.cancel(); } }); }
        @JavascriptInterface public boolean ttsAvailable() { return ttsOk; }
        @JavascriptInterface public void say(final String t) { ui.post(new Runnable() { public void run() {
            if (!ttsOk) { js("window.__tts&&__tts.done()"); return; }
            Bundle p = new Bundle(); tts.speak(t, TextToSpeech.QUEUE_FLUSH, p, "inm" + System.currentTimeMillis());
        } }); }
        @JavascriptInterface public void ttsStop() { ui.post(new Runnable() { public void run() { if (tts != null) tts.stop(); } }); }
        /* 2.7: fala com a voz do aparelho no idioma do curso (reserva se o áudio gravado faltar). Volta pro pt-BR depois. */
        @JavascriptInterface public boolean ttsLangAvailable(String lang) {
            if (!ttsOk || tts == null) return false;
            try { int r = tts.isLanguageAvailable(Locale.forLanguageTag(lang)); return r >= TextToSpeech.LANG_AVAILABLE; } catch (Throwable t) { return false; }
        }
        @JavascriptInterface public void sayLang(final String t, final String lang) { ui.post(new Runnable() { public void run() {
            if (!ttsOk || tts == null) { js("window.__tts&&__tts.done()"); return; }
            try {
                tts.setLanguage(Locale.forLanguageTag(lang)); tts.setPitch(1f); tts.setSpeechRate(0.9f);
                tts.speak(t, TextToSpeech.QUEUE_FLUSH, new Bundle(), "lang" + System.currentTimeMillis());
            } catch (Throwable e) { }
            ui.postDelayed(new Runnable() { public void run() { try { tts.setLanguage(new Locale("pt", "BR")); tts.setPitch(0.55f); tts.setSpeechRate(1.1f); } catch (Throwable e) { } } }, 4000);
        } }); }
        @JavascriptInterface public void copy(String t) {
            final String txt = t;
            ui.post(new Runnable() { public void run() {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("pix", txt));
            } });
        }
    }

    /* ponte JS -> anúncio premiado. JS recebe window.__ads.ev(tipo, info): loading|loaded|failed|shown|reward|closed */
    String defaultUnit() {
        try {
            ApplicationInfo ai = getPackageManager().getApplicationInfo(getPackageName(), PackageManager.GET_META_DATA);
            String u = ai.metaData != null ? ai.metaData.getString("inm.admob.rewarded_default") : null;
            if (u != null && u.startsWith("ca-app-pub-")) return u;
        } catch (Exception e) { }
        return TEST_REWARDED;
    }
    String unitOr(String u) { return (u != null && u.trim().startsWith("ca-app-pub-")) ? u.trim() : defaultUnit(); }
    void adEv(String t, String info) { js("window.__ads&&__ads.ev(" + q(t) + "," + q(info == null ? "" : info) + ")"); }
    void loadAd(String unit) {
        String u = unitOr(unit);
        if (rewarded != null && u.equals(rewardedUnit)) { adEv("loaded", ""); if (adShowWhenReady) showAd(); return; }
        if (adLoading) return;
        adLoading = true; rewardedUnit = u; adEv("loading", u.equals(TEST_REWARDED) ? "test" : "real");
        RewardedAd.load(this, u, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override public void onAdLoaded(RewardedAd ad) {
                adLoading = false; rewarded = ad; adEv("loaded", "");
                if (adShowWhenReady) showAd();
            }
            @Override public void onAdFailedToLoad(LoadAdError e) {
                adLoading = false; rewarded = null; boolean was = adShowWhenReady; adShowWhenReady = false;
                adEv("failed", e.getCode() + ":" + e.getMessage() + (was ? "" : ":preload"));
            }
        });
    }
    void showAd() {
        if (rewarded == null) { adShowWhenReady = true; loadAd(rewardedUnit); return; }
        adShowWhenReady = false; adEarned = false;
        final RewardedAd ad = rewarded; rewarded = null;
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override public void onAdShowedFullScreenContent() { adEv("shown", ""); }
            @Override public void onAdFailedToShowFullScreenContent(AdError e) { adEv("failed", e.getCode() + ":" + e.getMessage()); }
            @Override public void onAdDismissedFullScreenContent() { adEv("closed", adEarned ? "1" : "0"); }
        });
        ad.show(this, new OnUserEarnedRewardListener() {
            @Override public void onUserEarnedReward(RewardItem r) { adEarned = true; adEv("reward", r.getAmount() + " " + r.getType()); }
        });
    }
    class Ads {
        @JavascriptInterface public boolean available() { return true; }
        @JavascriptInterface public boolean isTestUnit(String unit) { return unitOr(unit).equals(TEST_REWARDED); }
        @JavascriptInterface public void preload(final String unit) { ui.post(new Runnable() { public void run() { adShowWhenReady = false; loadAd(unit); } }); }
        @JavascriptInterface public void show(final String unit) { ui.post(new Runnable() { public void run() {
            String u = unitOr(unit);
            if (rewarded != null && u.equals(rewardedUnit)) showAd();
            else { rewarded = null; adShowWhenReady = true; rewardedUnit = u; loadAd(u); }
        } }); }
    }

    /* ponte JS -> lembrete diário (2.6). Resposta da permissão: window.__rem.perm('granted'|'denied') */
    class Remind {
        @JavascriptInterface public boolean available() { return true; }
        @JavascriptInterface public String config() {
            android.content.SharedPreferences p = Reminder.p(Main.this);
            return "{\"on\":" + p.getBoolean("on", false) + ",\"h\":" + p.getInt("h", 19) + ",\"m\":" + p.getInt("m", 0)
                + ",\"perm\":" + q(Reminder.perm(Main.this)) + ",\"sdk\":" + Build.VERSION.SDK_INT + ",\"next\":" + p.getLong("next", 0) + "}";
        }
        @JavascriptInterface public String setOn(boolean on) {
            Reminder.p(Main.this).edit().putBoolean("on", on).apply();
            if (on) Reminder.ensureChannelIfAllowed(Main.this);
            Reminder.schedule(Main.this, false);
            return Reminder.perm(Main.this);
        }
        @JavascriptInterface public void setTime(int h, int m) {
            if (h < 0 || h > 23 || m < 0 || m > 59) return;
            Reminder.p(Main.this).edit().putInt("h", h).putInt("m", m).apply();
            Reminder.schedule(Main.this, false);
        }
        @JavascriptInterface public void practiced(String day, int streak) {
            Reminder.p(Main.this).edit().putString("last", day == null ? "" : day).putInt("streak", streak).apply();
            if (Reminder.day(0).equals(day)) Reminder.cancelShown(Main.this);
        }
        @JavascriptInterface public void setName(String n) { Reminder.p(Main.this).edit().putString("name", n == null ? "" : n).apply(); }
        @JavascriptInterface public void setCourse(String c) { Reminder.p(Main.this).edit().putString("course", c == null ? "en" : c).apply(); }
        @JavascriptInterface public boolean test() { return Reminder.notifyNow(Main.this, true); }
        @JavascriptInterface public void requestPermission() { ui.post(new Runnable() { public void run() { askNotif(); } }); }
        @JavascriptInterface public void openSettings() { ui.post(new Runnable() { public void run() {
            try {
                Intent i;
                if (Build.VERSION.SDK_INT >= 26) i = new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", getPackageName());
                else i = new Intent("android.settings.APPLICATION_DETAILS_SETTINGS", Uri.parse("package:" + getPackageName()));
                startActivity(i);
            } catch (Exception e) { }
        } }); }
    }
    void remPerm() { js("window.__rem&&__rem.perm(" + q(Reminder.perm(this)) + ")"); }
    void askNotif() {
        String st = Reminder.perm(this);
        if (st.equals("granted")) { Reminder.ensureChannel(this); remPerm(); return; }
        if (Build.VERSION.SDK_INT >= 33 && getApplicationInfo().targetSdkVersion >= 33) {
            Reminder.p(this).edit().putBoolean("asked", true).apply();
            requestPermissions(new String[]{Reminder.PERM}, REQ_NOTIF);   // Play (targetSdk 36)
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && st.equals("ask")) {
            // APK de sideload (targetSdk 29) no Android 13+: o sistema mostra a pergunta quando o 1º canal é criado
            notifPending = true; pausedSinceAsk = false;
            Reminder.ensureChannel(this);
            ui.postDelayed(new Runnable() { public void run() { if (notifPending && !pausedSinceAsk) { notifPending = false; remPerm(); } } }, 4000);
            return;
        }
        remPerm(); // denied em Android < 13 (usuário bloqueou nas configurações): JS oferece abrir as configurações
    }

    void startListening(String lang) {
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingLang = lang;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
            return;
        }
        if (!SpeechRecognizer.isRecognitionAvailable(this)) { js("window.__sr&&__sr.error('unavailable')"); return; }
        if (rec == null) {
            rec = SpeechRecognizer.createSpeechRecognizer(this);
            rec.setRecognitionListener(new RecognitionListener() {
                public void onReadyForSpeech(Bundle p) { js("window.__sr&&__sr.state('ready')"); }
                public void onBeginningOfSpeech() { js("window.__sr&&__sr.state('speech')"); }
                public void onRmsChanged(float v) { }
                public void onBufferReceived(byte[] b) { }
                public void onEndOfSpeech() { js("window.__sr&&__sr.state('end')"); }
                public void onError(int e) {
                    String c;
                    switch (e) {
                        case SpeechRecognizer.ERROR_NO_MATCH: case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: c = "no-speech"; break;
                        case SpeechRecognizer.ERROR_NETWORK: case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: case SpeechRecognizer.ERROR_SERVER: c = "network"; break;
                        case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: c = "not-allowed"; break;
                        case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: c = "busy"; break;
                        case SpeechRecognizer.ERROR_AUDIO: c = "audio"; break;
                        default: c = "erro-" + e;
                    }
                    js("window.__sr&&__sr.error(" + q(c) + ")");
                }
                public void onResults(Bundle r) {
                    ArrayList<String> m = r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    StringBuilder a = new StringBuilder("[");
                    if (m != null) for (int i = 0; i < m.size(); i++) { if (i > 0) a.append(','); a.append(q(m.get(i))); }
                    a.append(']');
                    js("window.__sr&&__sr.final(" + a + ")");
                }
                public void onPartialResults(Bundle r) {
                    ArrayList<String> m = r.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                    if (m != null && m.size() > 0) js("window.__sr&&__sr.partial(" + q(m.get(0)) + ")");
                }
                public void onEvent(int t, Bundle p) { }
            });
        }
        Intent it = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        it.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        it.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        it.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        it.putExtra("android.speech.extra.EXTRA_ADDITIONAL_LANGUAGES", new String[]{lang});
        it.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        it.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
        it.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
        try { rec.cancel(); rec.startListening(it); } catch (Exception ex) { js("window.__sr&&__sr.error('start')"); }
    }

    @Override public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        super.onRequestPermissionsResult(code, perms, res);
        if (code == REQ_NOTIF) { if (Reminder.perm(this).equals("granted")) Reminder.ensureChannel(this); remPerm(); return; }
        if (code == REQ_MIC_WEB) {
            android.webkit.PermissionRequest r = micReq; micReq = null; if (r == null) return;
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[]{android.webkit.PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            else { r.deny(); android.widget.Toast.makeText(this, "Sem permissão do microfone.", android.widget.Toast.LENGTH_LONG).show(); }
            return;
        }
        if (code == REQ_CAM_PERM) {
            if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) { if (camForVideo) startVideoCam(); else startCamera(); }
            else { android.widget.Toast.makeText(this, "Sem permissão da câmera. Escolhe da galeria.", android.widget.Toast.LENGTH_LONG).show(); fileDone(null); }
            return;
        }
        if (code != REQ_MIC) return;
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED && pendingLang != null) startListening(pendingLang);
        else js("window.__sr&&__sr.error('not-allowed')");
        pendingLang = null;
    }

    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); w.saveState(o); }
    @Override protected void onPause() {
        super.onPause();
        pausedSinceAsk = true;
        if (rec != null) rec.cancel();
        w.evaluateJavascript("document.querySelectorAll('audio').forEach(function(a){a.pause()})", null); w.onPause();
    }
    @Override protected void onResume() {
        super.onResume(); w.onResume(); if (upd != null) upd.onResume();
        if (notifPending && pausedSinceAsk) { notifPending = false; remPerm(); }
        js("window.__rem&&__rem.resume&&__rem.resume()"); // volta das configurações do Android: JS relê o estado
    }
    @Override protected void onDestroy() { if (rec != null) { rec.destroy(); rec = null; } if (tts != null) { tts.shutdown(); tts = null; } super.onDestroy(); }
    @Override public void onBackPressed() { handleBack(); }
    /* o JS decide: fecha modal, sai da lição (perguntando) ou pergunta antes de fechar o app (2.7). 'n' = pode fechar. */
    void handleBack() {
        w.evaluateJavascript("(window.__back && window.__back()) ? 'y' : 'n'", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (v == null || !v.contains("y")) finish(); }
        });
    }
    class AppBridge { @JavascriptInterface public void exit() { ui.post(new Runnable() { public void run() { finish(); } }); }
        @JavascriptInterface public int code() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; } } }
    class PhotoBridge { @JavascriptInterface public boolean available() { return true; } }

    /* ---- 2.7: foto de perfil: galeria ou câmera (FileProvider; CAMERA só é pedida quando escolhe a câmera) ---- */
    void photoChooser() {
        String[] op = {"📷 Tirar foto", "🖼️ Escolher da galeria"};
        new android.app.AlertDialog.Builder(this).setTitle("Foto")
            .setItems(op, new android.content.DialogInterface.OnClickListener() { public void onClick(android.content.DialogInterface d, int i) { if (i == 0) startCamera(); else startGallery(); } })
            .setOnCancelListener(new android.content.DialogInterface.OnCancelListener() { public void onCancel(android.content.DialogInterface d) { fileDone(null); } })
            .show();
    }
    void fileDone(Uri u) { if (fileCb != null) { fileCb.onReceiveValue(u == null ? null : new Uri[]{u}); fileCb = null; } }
    void startGallery() {
        try {
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE);
            startActivityForResult(Intent.createChooser(i, "Escolher foto"), REQ_FILE);
        } catch (Exception e) { fileDone(null); }
    }
    /* ---- 2.9.5: vídeo do chat: câmera (até 15 s, qualidade baixa) ou galeria; o app ainda diminui/corta no JS ---- */
    void videoChooser() {
        String[] op = {"🎬 Gravar vídeo (até 15 s)", "🖼️ Escolher da galeria"};
        new android.app.AlertDialog.Builder(this).setTitle("Vídeo")
            .setItems(op, new android.content.DialogInterface.OnClickListener() { public void onClick(android.content.DialogInterface d, int i) { if (i == 0) startVideoCam(); else startVideoGallery(); } })
            .setOnCancelListener(new android.content.DialogInterface.OnCancelListener() { public void onCancel(android.content.DialogInterface d) { fileDone(null); } })
            .show();
    }
    void startVideoGallery() {
        try {
            Intent i = new Intent(Intent.ACTION_GET_CONTENT).setType("video/*").addCategory(Intent.CATEGORY_OPENABLE);
            startActivityForResult(Intent.createChooser(i, "Escolher vídeo"), REQ_FILE);
        } catch (Exception e) { fileDone(null); }
    }
    void startVideoCam() {
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            camForVideo = true; requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAM_PERM); return;
        }
        try {
            java.io.File dir = new java.io.File(getCacheDir(), "fotos"); dir.mkdirs();
            java.io.File f = new java.io.File(dir, "video.mp4"); if (f.exists()) f.delete();
            vidUri = androidx.core.content.FileProvider.getUriForFile(this, getPackageName() + ".fotos", f);
            Intent i = new Intent(android.provider.MediaStore.ACTION_VIDEO_CAPTURE).putExtra(android.provider.MediaStore.EXTRA_OUTPUT, vidUri)
                .putExtra(android.provider.MediaStore.EXTRA_DURATION_LIMIT, 15).putExtra(android.provider.MediaStore.EXTRA_VIDEO_QUALITY, 0)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("video", vidUri));
            startActivityForResult(i, REQ_VID);
        } catch (Exception e) { android.widget.Toast.makeText(this, "Câmera indisponível", android.widget.Toast.LENGTH_SHORT).show(); fileDone(null); }
    }
    void startCamera() {
        camForVideo = false;
        if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAM_PERM); return;
        }
        try {
            java.io.File dir = new java.io.File(getCacheDir(), "fotos"); dir.mkdirs();
            java.io.File f = new java.io.File(dir, "camera.jpg"); if (f.exists()) f.delete();
            camUri = androidx.core.content.FileProvider.getUriForFile(this, getPackageName() + ".fotos", f);
            Intent i = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE).putExtra(android.provider.MediaStore.EXTRA_OUTPUT, camUri)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(ClipData.newRawUri("foto", camUri));
            startActivityForResult(i, REQ_CAM);
        } catch (Exception e) { android.widget.Toast.makeText(this, "Câmera indisponível", android.widget.Toast.LENGTH_SHORT).show(); fileDone(null); }
    }
    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_FILE) fileDone(res == RESULT_OK && data != null ? data.getData() : null);
        else if (req == REQ_CAM) fileDone(res == RESULT_OK ? camUri : null);
        else if (req == REQ_VID) {
            Uri u = null;
            if (res == RESULT_OK) {
                java.io.File f = new java.io.File(new java.io.File(getCacheDir(), "fotos"), "video.mp4");
                if (f.exists() && f.length() > 0) u = vidUri; else if (data != null) u = data.getData();
            }
            fileDone(u);
        }
    }
}
