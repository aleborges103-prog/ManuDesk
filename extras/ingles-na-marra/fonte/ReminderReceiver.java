package br.inglesnamarra.app;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Dispara o lembrete diário e reagenda depois de reiniciar o celular, atualizar o app ou mudar hora/fuso. */
public class ReminderReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        if (Reminder.ACTION.equals(a)) {
            if (Reminder.p(c).getBoolean("on", false)) Reminder.notifyNow(c, false);
            Reminder.schedule(c, true);
        } else {
            Reminder.schedule(c, false); // BOOT_COMPLETED, MY_PACKAGE_REPLACED, TIME_SET, TIMEZONE_CHANGED
        }
    }
}
