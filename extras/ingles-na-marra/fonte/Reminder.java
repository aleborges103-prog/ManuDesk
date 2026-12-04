package br.inglesnamarra.app;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import java.util.Calendar;
import java.util.Locale;

/** Lembrete diário (2.6): alarme inexato no horário que o aluno escolheu (padrão 19:00, hora do celular).
 *  Estado em SharedPreferences "inm_rem" (o receiver lê sem abrir o app): on, h, m, last (último dia praticado,
 *  yyyy-MM-dd, mandado pelo JS), streak, name, idx (rodízio das mensagens). Sem lição feita hoje -> notificação. */
final class Reminder {
    static final String PREFS = "inm_rem", CHANNEL = "lembrete", ACTION = "br.inglesnamarra.app.REMIND";
    static final int NOTIF_ID = 7001, REQ = 7002;
    static final String PERM = "android.permission.POST_NOTIFICATIONS";

    static SharedPreferences p(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static String day(int offsetDays) {
        Calendar k = Calendar.getInstance(); k.add(Calendar.DAY_OF_YEAR, offsetDays);
        return String.format(Locale.US, "%04d-%02d-%02d", k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH));
    }

    /** Permissão de notificação: granted | denied | ask (Android 13+ e ainda não concedida). */
    static String perm(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        boolean enabled = Build.VERSION.SDK_INT < 24 || nm == null || nm.areNotificationsEnabled();
        if (Build.VERSION.SDK_INT >= 33 && c.getApplicationInfo().targetSdkVersion >= 33) {
            if (c.checkSelfPermission(PERM) != PackageManager.PERMISSION_GRANTED)
                return p(c).getBoolean("asked", false) ? "denied" : "ask";
            return enabled ? "granted" : "denied";
        }
        if (Build.VERSION.SDK_INT >= 33 && !p(c).getBoolean("chan", false)) return "ask"; // app antigo no 13+: o próprio Android pergunta ao criar o canal
        return enabled ? "granted" : "denied";
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Lembrete diário", NotificationManager.IMPORTANCE_DEFAULT);
        ch.setDescription("O robô do Idiomas na Marra te chama pra praticar uma vez por dia");
        nm.createNotificationChannel(ch);
        p(c).edit().putBoolean("chan", true).apply();
    }

    /** Cria o canal só se isso não vai disparar a pergunta do Android 13 (app antigo) antes da explicação do app. */
    static void ensureChannelIfAllowed(Context c) { if (perm(c).equals("granted")) ensureChannel(c); }

    static PendingIntent alarmIntent(Context c) {
        Intent i = new Intent(c, ReminderReceiver.class).setAction(ACTION);
        return PendingIntent.getBroadcast(c, REQ, i, PendingIntent.FLAG_UPDATE_CURRENT | 0x04000000 /* FLAG_IMMUTABLE */);
    }

    /** (Re)agenda o próximo lembrete. afterFire: acabou de disparar, então o próximo é amanhã (nunca repete no mesmo dia). */
    static void schedule(Context c, boolean afterFire) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent pi = alarmIntent(c);
        am.cancel(pi);
        SharedPreferences s = p(c);
        if (!s.getBoolean("on", false)) return;
        Calendar k = Calendar.getInstance();
        long now = k.getTimeInMillis();
        k.set(Calendar.HOUR_OF_DAY, s.getInt("h", 19)); k.set(Calendar.MINUTE, s.getInt("m", 0));
        k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
        if (k.getTimeInMillis() <= now + 30000 || (afterFire && k.getTimeInMillis() - now < 6 * 3600000L)) k.add(Calendar.DAY_OF_YEAR, 1);
        long at = k.getTimeInMillis();
        s.edit().putLong("next", at).apply();
        if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        else am.set(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static final String[][] MSG = {
        {"🤖 Ô {n}, cadê tu?", "Teu {L} tá mofando aí. Bora fazer uma lição antes que eu enferruje de tédio."},
        {"🤖 Hora da marra!", "{n}, 5 minutinhos de {L}. Até tu consegue. Acho."},
        {"🤖 Bip-bop, preguiça detectada", "Meus sensores te pegaram no sofá, {n}. Levanta essa bunda e vem praticar."},
        {"🤖 Saudade de te xingar", "Faz tempo que tu não erra nada aqui comigo, {n}. Vem errar um pouquinho."},
        {"🤖 {T1}", "E tu tá onde, {n}? Bora estudar, porra."},
        {"🤖 A lição do dia tá te esperando", "Ela tá sentadinha no vácuo, {n}. Não faz isso com a coitada."},
        {"🤖 Ei, cabeça de bagre", "Tô falando contigo, {n}. Uma liçãozinha e eu paro de encher teu saco. Por hoje."},
        {"🤖 Relatório do robô", "Teu {L} hoje: 0%. Tua vergonha: 100%. Resolve isso aí, {n}."},
        {"🤖 {T2}", "Não? Pois é, {n}. Bora mudar isso agora."},
        {"🤖 Tá com medo de mim?", "Relaxa, {n}, eu só xingo um pouquinho. Vem fazer a lição do dia."},
        {"🤖 A série pode esperar", "Teu {L} não, {n}. Uma lição rapidinha e tu volta pro sofá."},
        {"🤖 Alarme de vergonha", "Até meu processador aprendeu {L} mais rápido, {n}. Deixa de ser mula e vem treinar."},
        {"🤖 Bora, bora, bora!", "{n}, levanta daí. Eu não fui programado pra ficar esperando, caramba."},
        {"🤖 Cinco minutos. Só isso.", "É o tempo de uma lição, {n}. Menos do que tu passa no grupo da família."},
        {"🤖 Teu eu do futuro mandou recado", "Ele disse: \"estuda, seu animal\". Recado dado, {n}."},
    };
    static final String[][] STREAK = {
        {"🔥 Tua sequência de {s} dias tá por um fio", "{n}, se tu não fizer uma lição hoje, ela vai pro saco. Bora!"},
        {"🔥 {s} dias jogados no lixo?", "Só se tu quiser, {n}. Uma lição e a sequência tá salva."},
        {"🔥 Alerta de sequência!", "{s} dias seguidos e tu vai amarelar justo hoje, {n}? Vem logo, porra."},
        {"🔥 Salva tua sequência, criatura", "Faltam poucas horas pros teus {s} dias virarem pó, {n}."},
        {"🔥 Não me decepciona agora", "{s} dias de marra, {n}. Hoje ainda falta. Bora fechar o dia."},
    };

    /** Troca {n} pelo nome; sem nome, tira o vocativo sem deixar vírgula sobrando. */
    /* 2.7: o lembrete fala do curso atual (idioma salvo pelo JS em "course") */
    static String course = "en";
    static String[] lang(String c) {
        if ("es".equals(c)) return new String[]{"espanhol", "¿Dónde estás?", "¿Hablas español?"};
        if ("fr".equals(c)) return new String[]{"francês", "Où es-tu?", "Tu parles français?"};
        if ("ru".equals(c)) return new String[]{"russo", "Где ты?", "Ты говоришь по-русски?"};
        if ("ja".equals(c)) return new String[]{"japonês", "どこにいるの？", "にほんご、はなせる？"};
        if ("zh".equals(c)) return new String[]{"chinês", "你在哪里？", "你会说中文吗？"};
        return new String[]{"inglês", "The book is on the table", "Do you speak English?"};
    }
    static String fill(String t, String name, int streak) {
        String[] L = lang(course);
        t = t.replace("{L}", L[0]).replace("{T1}", L[1]).replace("{T2}", L[2]);
        t = t.replace("{s}", String.valueOf(streak));
        if (name != null && name.trim().length() > 0) return t.replace("{n}", name.trim());
        t = t.replace("Ô {n}", "Ô criatura").replace(", {n}", "");
        if (t.startsWith("{n}, ")) { t = t.substring(5); t = Character.toUpperCase(t.charAt(0)) + t.substring(1); }
        return t.replace("{n}", "criatura");
    }

    /** Monta e mostra a notificação. force = botão "Testar lembrete" (ignora se já praticou hoje). */
    static boolean notifyNow(Context c, boolean force) {
        SharedPreferences s = p(c);
        String last = s.getString("last", ""), today = day(0);
        if (!force && today.equals(last)) return false;           // já fez lição hoje
        if (perm(c).equals("denied") && Build.VERSION.SDK_INT >= 33) return false;
        ensureChannel(c);
        int streak = s.getInt("streak", 0);
        boolean risk = day(-1).equals(last) && streak >= 2; // "1 dias" ficaria feio; sequência de 1 dia usa as normais
        int idx = s.getInt("idx", 0);
        String[] m = risk ? STREAK[idx % STREAK.length] : MSG[idx % MSG.length];
        s.edit().putInt("idx", idx + 1).apply();
        course = s.getString("course", "en");
        String name = s.getString("name", ""), title = fill(m[0], name, streak), body = fill(m[1], name, streak);
        Intent open = new Intent(c, Main.class).setAction(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        PendingIntent pi = PendingIntent.getActivity(c, NOTIF_ID, open, PendingIntent.FLAG_UPDATE_CURRENT | 0x04000000);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CHANNEL) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_notif).setContentTitle(title).setContentText(body)
         .setStyle(new Notification.BigTextStyle().bigText(body)).setContentIntent(pi).setAutoCancel(true)
         .setColor(0xFFD9600A).setCategory(Notification.CATEGORY_REMINDER);
        if (Build.VERSION.SDK_INT < 26) b.setDefaults(Notification.DEFAULT_SOUND | Notification.DEFAULT_VIBRATE);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        try { nm.notify(NOTIF_ID, b.build()); return true; } catch (Exception e) { return false; }
    }

    static void cancelShown(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_ID);
    }
}
