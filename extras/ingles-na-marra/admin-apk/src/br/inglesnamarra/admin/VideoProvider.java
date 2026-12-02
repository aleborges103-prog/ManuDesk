package br.inglesnamarra.admin;
import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/* FileProvider mínimo (sem androidx): expõe só cache/videos/<arquivo> pro compartilhamento do comercial. */
public class VideoProvider extends ContentProvider {
    static final String AUTH = "br.inglesnamarra.admin.files";
    static File dir(Context c) { File d = new File(c.getCacheDir(), "videos"); d.mkdirs(); return d; }
    static Uri uri(String name) { return Uri.parse("content://" + AUTH + "/videos/" + Uri.encode(name)); }
    File file(Uri u) throws FileNotFoundException {
        String n = u.getLastPathSegment(); if (n == null) throw new FileNotFoundException();
        File f = new File(dir(getContext()), new File(n).getName());
        if (!f.exists()) throw new FileNotFoundException(n); return f;
    }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { String n = String.valueOf(u.getLastPathSegment()); return n.endsWith(".webm") ? "video/webm" : "video/mp4"; }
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
