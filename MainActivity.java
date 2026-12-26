package app.subjectcalculator;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.webkit.*;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.content.ContentValues;
import android.net.Uri;
import java.io.*;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;

public class MainActivity extends Activity {
    private WebView web;
    private Store store;
    private String pendingExport;
    private static class Store extends SQLiteOpenHelper {
        Store(Activity a) { super(a, "calculator.db", null, 1); }
        public void onCreate(SQLiteDatabase db) { db.execSQL("CREATE TABLE state (id INTEGER PRIMARY KEY, data TEXT NOT NULL)"); }
        public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
            throw new IllegalStateException("Migration required");
        }
        synchronized String load() {
            try (Cursor c = getReadableDatabase().rawQuery("SELECT data FROM state WHERE id=1", null)) {
                return c.moveToFirst() ? c.getString(0) : "[]";
            }
        }
        synchronized void save(String data) {
            try { new JSONArray(data); } catch (Exception e) { throw new IllegalArgumentException(e); }
            ContentValues v = new ContentValues(); v.put("id", 1); v.put("data", data);
            if (getWritableDatabase().insertWithOnConflict("state", null, v, SQLiteDatabase.CONFLICT_REPLACE) == -1)
                throw new IllegalStateException("Cannot save");
        }
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        store = new Store(this);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        // Android asset URLs remain available when general file access is disabled.
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }
    public class Bridge {
        @JavascriptInterface public String load() { return store.load(); }
        @JavascriptInterface public void save(String data) { store.save(data); }
        @JavascriptInterface public void exportDb(String data) {
            runOnUiThread(() -> {
                pendingExport = data;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json")
                    .addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_TITLE, "calculator-db.json");
                startActivityForResult(i, 1);
            });
        }
        @JavascriptInterface public void importDb() {
            runOnUiThread(() -> startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .setType("application/json").addCategory(Intent.CATEGORY_OPENABLE), 2));
        }
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try {
            if (request == 1 && pendingExport != null) {
                try (OutputStream out = getContentResolver().openOutputStream(uri)) {
                    out.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                }
                pendingExport = null;
            } else if (request == 2) {
                try (InputStream in = getContentResolver().openInputStream(uri)) {
                    ByteArrayOutputStream buf = new ByteArrayOutputStream();
                    byte[] block = new byte[4096]; int n;
                    while ((n = in.read(block)) != -1) {
                        if (buf.size() + n > 5000000) throw new IOException("File too large");
                        buf.write(block, 0, n);
                    }
                    String json = new String(buf.toByteArray(), StandardCharsets.UTF_8);
                    String quoted = org.json.JSONObject.quote(json);
                    web.evaluateJavascript("importDatabase(" + quoted + ")", null);
                }
            }
        } catch (Exception e) {
            android.widget.Toast.makeText(this, "Ошибка файла", android.widget.Toast.LENGTH_LONG).show();
        }
    }
}
