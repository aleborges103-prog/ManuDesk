package br.inglesnamarra.upd;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/* FileProvider mínimo (sem androidx): entrega só cache/upd/<arquivo>.apk ao instalador do Android.
   Authority = <pacote>.upd (declarado no AndroidManifest de cada app). */
public class UpdProvider extends ContentProvider {
    File file(Uri u) throws FileNotFoundException {
        String n = u.getLastPathSegment(); if (n == null || !n.endsWith(".apk")) throw new FileNotFoundException();
        File f = new File(new File(getContext().getCacheDir(), "upd"), new File(n).getName());
        if (!f.isFile()) throw new FileNotFoundException(n); return f;
    }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "application/vnd.android.package-archive"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException { return ParcelFileDescriptor.open(file(u), ParcelFileDescriptor.MODE_READ_ONLY); }
    @Override public Cursor query(Uri u, String[] proj, String sel, String[] args, String sort) {
        File f; try { f = file(u); } catch (FileNotFoundException e) { return null; }
        MatrixCursor c = new MatrixCursor(new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE });
        c.addRow(new Object[] { f.getName(), f.length() }); return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
