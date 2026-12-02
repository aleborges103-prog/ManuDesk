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
import java.util.ArrayList;

public class Main extends Activity {
    WebView w;
    SpeechRecognizer rec;
    TextToSpeech tts; boolean ttsOk = false;
    Handler ui = new Handler(Looper.getMainLooper());
    String pendingLang = null;
    static final int REQ_MIC = 42;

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
        w.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                if (url.startsWith("file:")) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { }
                return true;
            }
        });
        w.setWebChromeClient(new WebChromeClient());
        w.addJavascriptInterface(new Bridge(), "AndroidSpeech");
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
        setContentView(w);
        if (b != null) w.restoreState(b); else w.loadUrl("file:///android_asset/index.html");
    }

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
        @JavascriptInterface public void copy(String t) {
            final String txt = t;
            ui.post(new Runnable() { public void run() {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("pix", txt));
            } });
        }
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
        if (code != REQ_MIC) return;
        if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED && pendingLang != null) startListening(pendingLang);
        else js("window.__sr&&__sr.error('not-allowed')");
        pendingLang = null;
    }

    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); w.saveState(o); }
    @Override protected void onPause() {
        super.onPause();
        if (rec != null) rec.cancel();
        w.evaluateJavascript("document.querySelectorAll('audio').forEach(function(a){a.pause()})", null); w.onPause();
    }
    @Override protected void onResume() { super.onResume(); w.onResume(); }
    @Override protected void onDestroy() { if (rec != null) { rec.destroy(); rec = null; } if (tts != null) { tts.shutdown(); tts = null; } super.onDestroy(); }
    @Override public void onBackPressed() {
        w.evaluateJavascript("(window.__back && window.__back()) ? 'y' : 'n'", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (v == null || !v.contains("y")) finish(); }
        });
    }
}
