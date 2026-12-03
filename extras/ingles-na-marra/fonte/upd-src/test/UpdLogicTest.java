import br.inglesnamarra.upd.UpdLogic;
import java.util.*;
public class UpdLogicTest {
    static int fails = 0, n = 0;
    static void ok(boolean c, String m) { n++; if (!c) { fails++; System.out.println("FALHOU: " + m); } }
    public static void main(String[] a) throws Exception {
        long now = 1_800_000_000_000L, D = UpdLogic.DAY_MS;
        ok(!UpdLogic.offerApk(5, 5, false, 0, 0, now), "mesma versão não oferece");
        ok(!UpdLogic.offerApk(4, 5, true, 0, 0, now), "versão menor nunca");
        ok(UpdLogic.offerApk(6, 5, false, 0, 0, now), "versão maior oferece");
        ok(!UpdLogic.offerApk(6, 5, false, 6, now - 3600_000, now), "Depois há 1h: não insiste");
        ok(UpdLogic.offerApk(6, 5, false, 6, now - D - 1, now), "Depois há >24h: oferece de novo");
        ok(UpdLogic.offerApk(7, 5, false, 6, now - 60_000, now), "Depois na 6, saiu a 7: oferece");
        ok(UpdLogic.offerApk(6, 5, true, 6, now - 60_000, now), "manual ignora Depois");
        ok(UpdLogic.dueCheck(0, now) && UpdLogic.dueCheck(now - D, now) && !UpdLogic.dueCheck(now - D + 1000, now) && UpdLogic.dueCheck(now + 5000, now), "checagem diária");
        ok(UpdLogic.overlayValid(200, 5, 100, 5), "overlay mais novo e APK ok");
        ok(!UpdLogic.overlayValid(100, 5, 100, 5), "overlay igual ao embutido: não");
        ok(!UpdLogic.overlayValid(90, 5, 100, 6), "APK novo com conteúdo mais novo ignora overlay velho");
        ok(!UpdLogic.overlayValid(200, 6, 100, 5), "overlay exige APK mais novo");
        ok(UpdLogic.safePath("audio/en/ab12.mp3") && UpdLogic.safePath("index.html"), "caminho normal");
        for (String bad : new String[]{"../x", "/etc/x", "a/../b", "a//b", "", "a\\b", "a b", "./a"}) ok(!UpdLogic.safePath(bad), "caminho ruim " + bad);
        String h1 = "a".repeat(64), h2 = "b".repeat(64);
        Map<String,String> bun = new HashMap<>(); bun.put("app.js", h1); bun.put("data.js", h1); bun.put("audio/x.mp3", h1);
        Map<String,String> rem = new HashMap<>(); rem.put("app.js", h2); rem.put("data.js", h1); rem.put("audio/new.mp3", h2); rem.put("../evil", h2); rem.put("bad.js", "zz");
        ok(UpdLogic.toDownload(rem, bun).equals(Arrays.asList("app.js", "audio/new.mp3")), "baixa só o que mudou: " + UpdLogic.toDownload(rem, bun));
        ok(UpdLogic.toDownload(bun, bun).isEmpty(), "nada mudou = nada a baixar");
        ok("audio/x.mp3".equals(UpdLogic.assetPath("file:///android_asset/audio/x.mp3?v=1#t", "file:///android_asset/")), "assetPath query/hash");
        ok("index.html".equals(UpdLogic.assetPath("file:///android_asset/index.html", "file:///android_asset/")), "assetPath index");
        ok(UpdLogic.assetPath("https://x.supabase.co/rest", "file:///android_asset/") == null, "rede não é interceptada");
        ok(UpdLogic.assetPath("file:///android_asset/%2e%2e/x", "file:///android_asset/") == null, "traversal codificado barrado");
        ok(UpdLogic.mime("a.mp3").equals("audio/mpeg") && UpdLogic.mime("a.js").equals("application/javascript") && UpdLogic.isText("x.html") && !UpdLogic.isText("x.png"), "mime");
        ok(UpdLogic.sha256(new java.io.ByteArrayInputStream("abc".getBytes())).equals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"), "sha256");
        System.out.println(n + " checagens, " + fails + " falhas"); System.exit(fails == 0 ? 0 : 1);
    }
}
