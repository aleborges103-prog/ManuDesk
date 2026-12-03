package br.inglesnamarra.upd;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/* Regras puras do atualizador (sem Android), testáveis com o JDK: ver upd-src/test/UpdLogicTest.java. */
public final class UpdLogic {
    private UpdLogic() { }
    public static final long DAY_MS = 24L * 3600 * 1000;

    /* Oferece o APK novo? manual = tocou "Procurar atualização" (ignora o "Depois"). */
    public static boolean offerApk(int remoteCode, int myCode, boolean manual, int skippedCode, long skippedAt, long now) {
        if (remoteCode <= myCode) return false;
        if (manual) return true;
        return !(skippedCode == remoteCode && now - skippedAt < DAY_MS);
    }

    /* Hora de checar de novo (abriu o app / voltou pra ele)? */
    public static boolean dueCheck(long lastCheck, long now) { return lastCheck <= 0 || now - lastCheck >= DAY_MS || now < lastCheck; }

    /* Conteúdo baixado (overlay) vale? Só se for mais novo que o embutido no APK e este APK atender o mínimo. */
    public static boolean overlayValid(long overlayV, int overlayMinCode, long bundledV, int myCode) {
        return overlayV > bundledV && myCode >= overlayMinCode;
    }

    /* caminho relativo seguro (sem "..", sem barra inicial, só caracteres comuns) */
    public static boolean safePath(String p) {
        if (p == null || p.isEmpty() || p.length() > 200 || p.startsWith("/") || p.contains("\\")) return false;
        for (String s : p.split("/")) if (s.isEmpty() || s.equals(".") || s.equals("..")) return false;
        return p.matches("[A-Za-z0-9._/\\-]+");
    }

    /* Arquivos do índice remoto que diferem do que veio no APK = o que precisa baixar. */
    public static List<String> toDownload(Map<String, String> remote, Map<String, String> bundled) {
        List<String> out = new ArrayList<String>();
        for (Map.Entry<String, String> e : remote.entrySet()) {
            String p = e.getKey(), h = e.getValue();
            if (!safePath(p) || h == null || !h.matches("[0-9a-f]{64}")) continue;
            if (!h.equals(bundled.get(p))) out.add(p);
        }
        java.util.Collections.sort(out);
        return out;
    }

    /* "file:///android_asset/audio/x.mp3?v=1#a" -> "audio/x.mp3" (null se não for asset) */
    public static String assetPath(String url, String prefix) {
        if (url == null || !url.startsWith(prefix)) return null;
        String p = url.substring(prefix.length());
        int i = p.indexOf('?'); if (i >= 0) p = p.substring(0, i);
        i = p.indexOf('#'); if (i >= 0) p = p.substring(0, i);
        try { p = java.net.URLDecoder.decode(p.replace("+", "%2B"), "UTF-8"); } catch (Exception e) { return null; }
        return safePath(p) ? p : null;
    }

    public static String mime(String p) {
        String l = p.toLowerCase();
        if (l.endsWith(".html") || l.endsWith(".htm")) return "text/html";
        if (l.endsWith(".js")) return "application/javascript";
        if (l.endsWith(".json")) return "application/json";
        if (l.endsWith(".css")) return "text/css";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".jpg") || l.endsWith(".jpeg")) return "image/jpeg";
        if (l.endsWith(".svg")) return "image/svg+xml";
        if (l.endsWith(".mp3")) return "audio/mpeg";
        if (l.endsWith(".mp4")) return "video/mp4";
        if (l.endsWith(".webm")) return "video/webm";
        if (l.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }
    public static boolean isText(String p) { String m = mime(p); return m.startsWith("text/") || m.endsWith("javascript") || m.endsWith("json") || m.endsWith("svg+xml"); }

    public static String sha256(File f) throws Exception { InputStream in = new FileInputStream(f); try { return sha256(in); } finally { in.close(); } }
    public static String sha256(InputStream in) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256"); byte[] b = new byte[65536]; int n;
        while ((n = in.read(b)) > 0) md.update(b, 0, n);
        StringBuilder s = new StringBuilder(); for (byte x : md.digest()) s.append(String.format("%02x", x & 0xff)); return s.toString();
    }
    public static void rm(File f) {
        if (f == null || !f.exists()) return;
        File[] k = f.listFiles(); if (k != null) for (File c : k) rm(c);
        f.delete();
    }
}
