package br.inglesnamarra.upd;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.ProgressDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceResponse;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import org.json.JSONObject;

/*
 * Atualizador do Idiomas na Marra (app do aluno e painel admin).
 *  1) APK: lê BASE/version.json; se versionCode remoto > o instalado, mostra "Nova versão disponível",
 *     baixa o APK (confere tamanho + SHA-256) e abre o instalador do Android. O usuário toca "Instalar"
 *     (o Android não deixa instalar sozinho fora da Play Store; na 1ª vez pede "permitir desta fonte").
 *  2) Conteúdo (HTML/JS/lições/áudio): version.json -> web.<kind> {v, minCode, index}. Se v > versão embutida
 *     no APK (assets/webfiles.json), baixa só os arquivos que mudaram (SHA-256 conferido) para files/webup/<kind>/new,
 *     e na PRÓXIMA abertura do app eles passam a valer (troca atômica). O WebView continua abrindo
 *     file:///android_asset/...; shouldInterceptRequest entrega o arquivo novo quando existe. Sem internet = usa o
 *     que já tem (baixado ou embutido). "disabled": true no web.<kind> desliga e apaga o conteúdo baixado.
 */
public class Updater {
    public static final String BASE = "https://raw.githubusercontent.com/aleborges103-prog/ManuDesk/main/extras/ingles-na-marra/";
    static final String ASSET = "file:///android_asset/";
    final Activity a; final String kind; final Handler ui = new Handler(Looper.getMainLooper());
    final SharedPreferences sp; final File root, cur, stage;
    final int myCode; final String myName;
    long bundledV = 0; Map<String, String> bundled = new HashMap<String, String>();
    volatile File activeDir = null; volatile Map<String, String> active = null; long activeV = 0;
    volatile boolean checking = false; File pendingInstall = null; boolean dialogUp = false;

    public Updater(Activity a, String kind) {
        this.a = a; this.kind = kind;
        sp = a.getSharedPreferences("inm_upd", 0);
        root = new File(a.getFilesDir(), "webup/" + kind); cur = new File(root, "cur"); stage = new File(root, "new");
        int c = 0; String n = "?";
        try { android.content.pm.PackageInfo pi = a.getPackageManager().getPackageInfo(a.getPackageName(), 0); c = pi.versionCode; n = pi.versionName; } catch (Exception e) { }
        myCode = c; myName = n;
        try {
            JSONObject j = new JSONObject(read(a.getAssets().open("webfiles.json")));
            bundledV = j.optLong("v", 0); bundled = map(j.optJSONObject("files"));
        } catch (Throwable t) { }
        try { promoteAndLoad(); } catch (Throwable t) { activeDir = null; active = null; }
    }

    /* troca o conteúdo pronto (new -> cur) e decide se o cur vale */
    void promoteAndLoad() throws Exception {
        if (new File(stage, ".ready").exists()) { UpdLogic.rm(cur); if (!stage.renameTo(cur)) UpdLogic.rm(stage); }
        else if (stage.exists()) UpdLogic.rm(stage); // download interrompido
        File m = new File(cur, ".meta.json");
        if (!m.exists()) return;
        JSONObject j = new JSONObject(read(new FileInputStream(m)));
        long v = j.optLong("v", 0); int min = j.optInt("minCode", Integer.MAX_VALUE);
        if (!UpdLogic.overlayValid(v, min, bundledV, myCode)) { UpdLogic.rm(cur); return; }
        Map<String, String> f = map(j.optJSONObject("files"));
        for (String p : f.keySet()) if (!new File(cur, p).isFile()) { UpdLogic.rm(cur); return; }
        activeV = v; active = f; activeDir = cur;
    }

    /* chamado pelo WebViewClient.shouldInterceptRequest */
    public WebResourceResponse intercept(String url) {
        Map<String, String> f = active; File d = activeDir;
        if (f == null || d == null) return null;
        String p = UpdLogic.assetPath(url, ASSET);
        if (p == null || !f.containsKey(p)) return null;
        try { return new WebResourceResponse(UpdLogic.mime(p), UpdLogic.isText(p) ? "utf-8" : null, new FileInputStream(new File(d, p))); }
        catch (Exception e) { return null; }
    }

    public void onCreate() { check(false); }
    public void onResume() {
        if (pendingInstall != null) { File f = pendingInstall; pendingInstall = null; launchInstaller(f); return; }
        if (UpdLogic.dueCheck(sp.getLong("last", 0), System.currentTimeMillis())) check(false);
    }

    public void check(final boolean manual) {
        if (checking) return; checking = true;
        new Thread(new Runnable() { public void run() {
            try {
                JSONObject j = new JSONObject(get(BASE + "version.json?t=" + (System.currentTimeMillis() / 60000)));
                sp.edit().putLong("last", System.currentTimeMillis()).apply();
                final JSONObject apk = j.optJSONObject(kind);
                boolean offered = false;
                if (apk != null && UpdLogic.offerApk(apk.optInt("versionCode", 0), myCode, manual, sp.getInt("skipCode", 0), sp.getLong("skipAt", 0), System.currentTimeMillis())) {
                    offered = true; ui.post(new Runnable() { public void run() { offer(apk); } });
                }
                JSONObject web = j.optJSONObject("web"); web = web != null ? web.optJSONObject(kind) : null;
                if (web != null) syncWeb(web);
                if (manual && !offered) toast(stage.exists() && new File(stage, ".ready").exists() ? "Conteúdo novo baixado: vale na próxima vez que abrir o app." : "Você já está na versão mais nova (" + myName + ").");
            } catch (Throwable t) { if (manual) toast("Não deu para procurar atualização (sem internet?)."); }
            finally { checking = false; }
        } }).start();
    }

    void syncWeb(JSONObject web) throws Exception {
        if (web.optBoolean("disabled", false)) { UpdLogic.rm(stage); UpdLogic.rm(cur); active = null; activeDir = null; return; }
        long v = web.optLong("v", 0); int min = web.optInt("minCode", Integer.MAX_VALUE);
        if (v <= bundledV) { UpdLogic.rm(stage); return; }       // o APK já tem isso (cur antigo some na próxima abertura)
        if (myCode < min) return;                               // precisa de APK novo pra esse conteúdo
        if (v == activeV) return;                               // já está usando
        File ready = new File(stage, ".ready");
        if (ready.exists()) { try { if (new JSONObject(read(new FileInputStream(new File(stage, ".meta.json")))).optLong("v") == v) return; } catch (Exception e) { } }
        String idx = web.optString("index", "web-" + kind + ".json");
        if (!UpdLogic.safePath(idx)) return;
        JSONObject ij = new JSONObject(get(BASE + idx + "?v=" + v));
        if (ij.optLong("v", -1) != v) return;                   // cache do GitHub ainda velho: tenta depois
        String base = ij.optString("base", "");
        if (!UpdLogic.safePath(base + "x")) base = "";
        Map<String, String> remote = map(ij.optJSONObject("files"));
        List<String> need = UpdLogic.toDownload(remote, bundled);
        UpdLogic.rm(stage); stage.mkdirs();
        Map<String, String> got = new HashMap<String, String>();
        for (String p : need) {
            String h = remote.get(p); File dst = new File(stage, p); dst.getParentFile().mkdirs();
            File old = activeDir != null ? new File(activeDir, p) : null;
            if (old != null && active != null && h.equals(active.get(p)) && old.isFile()) copy(new FileInputStream(old), dst);
            else download(BASE + base + p + "?v=" + v, dst, -1, null);
            if (!h.equals(UpdLogic.sha256(dst))) { UpdLogic.rm(stage); return; } // conteúdo misturado (cache): tenta depois
            got.put(p, h);
        }
        JSONObject meta = new JSONObject(); meta.put("v", v); meta.put("minCode", min); meta.put("files", new JSONObject(got));
        write(new File(stage, ".meta.json"), meta.toString());
        write(ready, "1");
    }

    /* ---------- APK ---------- */
    void offer(final JSONObject apk) {
        if (dialogUp || a.isFinishing()) return; dialogUp = true;
        final int code = apk.optInt("versionCode");
        String notes = apk.optString("notes", "").trim();
        new AlertDialog.Builder(a).setTitle("Nova versão disponível")
            .setMessage("Versão " + apk.optString("versionName", "" + code) + " (você tem a " + myName + ")." + (notes.isEmpty() ? "" : "\n\n" + notes)
                + "\n\nTocando em Atualizar, o app baixa a versão nova e o Android pede pra você tocar em \"Instalar\". Teu progresso não se perde.")
            .setCancelable(true)
            .setPositiveButton("Atualizar", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int i) { dialogUp = false; downloadApk(apk); } })
            .setNegativeButton("Depois", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int i) { dialogUp = false; sp.edit().putInt("skipCode", code).putLong("skipAt", System.currentTimeMillis()).apply(); } })
            .setOnCancelListener(new DialogInterface.OnCancelListener() { public void onCancel(DialogInterface d) { dialogUp = false; sp.edit().putInt("skipCode", code).putLong("skipAt", System.currentTimeMillis()).apply(); } })
            .show();
    }

    @SuppressWarnings("deprecation")
    void downloadApk(final JSONObject apk) {
        final ProgressDialog pd = new ProgressDialog(a);
        pd.setTitle("Baixando atualização…"); pd.setProgressStyle(ProgressDialog.STYLE_HORIZONTAL); pd.setMax(100); pd.setCancelable(false); pd.show();
        new Thread(new Runnable() { public void run() {
            try {
                File dir = Build.VERSION.SDK_INT >= 24 ? new File(a.getCacheDir(), "upd") : a.getExternalFilesDir(null);
                if (dir == null) dir = new File(a.getCacheDir(), "upd");
                dir.mkdirs();
                File[] olds = dir.listFiles(); if (olds != null) for (File o : olds) if (o.getName().endsWith(".apk")) o.delete();
                final File f = new File(dir, kind + "-" + apk.optInt("versionCode") + ".apk");
                long size = apk.optLong("size", -1);
                download(apk.getString("apk") + "?v=" + apk.optInt("versionCode"), f, size, pd);
                String want = apk.optString("sha256", "");
                if ((size > 0 && f.length() != size) || (!want.isEmpty() && !want.equals(UpdLogic.sha256(f)))) { f.delete(); throw new Exception("arquivo diferente do esperado"); }
                ui.post(new Runnable() { public void run() { try { pd.dismiss(); } catch (Exception e) { } install(f); } });
            } catch (final Throwable t) {
                ui.post(new Runnable() { public void run() { try { pd.dismiss(); } catch (Exception e) { }
                    new AlertDialog.Builder(a).setMessage("Não consegui baixar a atualização (" + t.getMessage() + "). Tenta de novo mais tarde.").setPositiveButton("OK", null).show(); } });
            }
        } }).start();
    }

    void install(final File f) {
        if (Build.VERSION.SDK_INT >= 26 && !a.getPackageManager().canRequestPackageInstalls()) {
            new AlertDialog.Builder(a).setTitle("Só na primeira vez")
                .setMessage("O Android vai abrir uma tela: ligue \"Permitir desta fonte\" e volte. Depois é só tocar em \"Instalar\".")
                .setPositiveButton("Abrir", new DialogInterface.OnClickListener() { public void onClick(DialogInterface d, int i) {
                    pendingInstall = f;
                    try { a.startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName()))); }
                    catch (Exception e) { pendingInstall = null; launchInstaller(f); }
                } }).setNegativeButton("Cancelar", null).show();
            return;
        }
        launchInstaller(f);
    }

    void launchInstaller(File f) {
        try {
            Uri u = Build.VERSION.SDK_INT >= 24 ? Uri.parse("content://" + a.getPackageName() + ".upd/" + Uri.encode(f.getName())) : Uri.fromFile(f);
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(u, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            a.startActivity(i);
        } catch (Exception e) {
            new AlertDialog.Builder(a).setMessage("Não consegui abrir o instalador: " + e.getMessage()).setPositiveButton("OK", null).show();
        }
    }

    /* ---------- ponte JS (opcional): window.AndroidUpdate ---------- */
    public Object bridge() { return new JsBridge(this); }
    public static class JsBridge {
        final Updater u; JsBridge(Updater u) { this.u = u; }
        @JavascriptInterface public String info() { return u.myName + " (" + u.myCode + ")" + (u.activeV > 0 ? " · conteúdo " + u.activeV : ""); }
        @JavascriptInterface public void check() { u.ui.post(new Runnable() { public void run() { u.check(true); } }); }
    }

    /* ---------- util ---------- */
    void toast(final String m) { ui.post(new Runnable() { public void run() { try { android.widget.Toast.makeText(a, m, android.widget.Toast.LENGTH_LONG).show(); } catch (Exception e) { } } }); }
    static Map<String, String> map(JSONObject o) {
        Map<String, String> m = new HashMap<String, String>(); if (o == null) return m;
        Iterator<String> it = o.keys(); while (it.hasNext()) { String k = it.next(); m.put(k, o.optString(k)); } return m;
    }
    static HttpURLConnection open(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setUseCaches(false); c.setInstanceFollowRedirects(true);
        c.setRequestProperty("Cache-Control", "no-cache");
        if (c.getResponseCode() != 200) { int rc = c.getResponseCode(); c.disconnect(); throw new Exception("HTTP " + rc); }
        return c;
    }
    static String get(String url) throws Exception { HttpURLConnection c = open(url); try { return read(c.getInputStream()); } finally { c.disconnect(); } }
    @SuppressWarnings("deprecation")
    static void download(String url, File dst, long size, final ProgressDialog pd) throws Exception {
        HttpURLConnection c = open(url);
        long total = size > 0 ? size : c.getContentLength();
        File tmp = new File(dst.getPath() + ".part");
        InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(tmp);
        try {
            byte[] b = new byte[65536]; int n; long done = 0; int last = -1;
            while ((n = in.read(b)) > 0) {
                out.write(b, 0, n); done += n;
                if (pd != null && total > 0) { int pc = (int) (done * 100 / total); if (pc != last) { last = pc; pd.setProgress(pc); } }
            }
        } finally { out.close(); in.close(); c.disconnect(); }
        if (!tmp.renameTo(dst)) throw new Exception("rename");
    }
    static void copy(InputStream in, File dst) throws Exception {
        OutputStream out = new FileOutputStream(dst);
        try { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n); } finally { out.close(); in.close(); }
    }
    static String read(InputStream in) throws Exception {
        BufferedReader r = new BufferedReader(new InputStreamReader(in, "UTF-8"));
        try { StringBuilder s = new StringBuilder(); char[] b = new char[8192]; int n; while ((n = r.read(b)) > 0) s.append(b, 0, n); return s.toString(); } finally { r.close(); }
    }
    static void write(File f, String s) throws Exception { OutputStream o = new FileOutputStream(f); try { o.write(s.getBytes("UTF-8")); } finally { o.close(); } }
}
