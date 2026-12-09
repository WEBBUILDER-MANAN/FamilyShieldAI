package in.familyshield.app.appsafety;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;

/**
 * Receives text, images and PDFs that the user shares to FamilyShield from another app (Android "Share" menu).
 * Shared files are copied into this app's private cache; the web app reads them and nothing is uploaded until
 * the user chooses to check them.
 */
@CapacitorPlugin(name = "ShareReceiver")
public class ShareReceiverPlugin extends Plugin {
    private static final long MAX = 20L * 1024 * 1024;
    private JSObject pending;

    @Override
    public void load() {
        handle(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        handle(intent);
    }

    private void handle(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction())) return;
        String type = intent.getType() == null ? "" : intent.getType();
        JSObject item = new JSObject();
        Uri stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        if (stream != null && (type.startsWith("image/") || type.equals("application/pdf"))) {
            File f = copy(stream);
            if (f == null) return;
            item.put("kind", "file");
            item.put("path", f.getAbsolutePath());
            item.put("mimeType", type);
            item.put("name", nameOf(stream));
        } else {
            CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (text == null) return;
            String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
            item.put("kind", "text");
            item.put("text", (subject != null && !text.toString().contains(subject) ? subject + "\n" : "") + text);
        }
        // Consume the intent so a rotation or restart doesn't deliver it twice.
        intent.setAction(Intent.ACTION_MAIN);
        pending = item;
        notifyListeners("shared", item, true);
    }

    private String nameOf(Uri uri) {
        try (Cursor c = getContext().getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) return c.getString(0);
        } catch (Exception ignored) { }
        return "shared-file";
    }

    private File copy(Uri uri) {
        File dir = new File(getContext().getCacheDir(), "shared");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        File[] old = dir.listFiles();
        if (old != null) for (File o : old) //noinspection ResultOfMethodCallIgnored
            o.delete();
        File out = new File(dir, "item-" + System.nanoTime());
        try (InputStream in = getContext().getContentResolver().openInputStream(uri); FileOutputStream os = new FileOutputStream(out)) {
            if (in == null) return null;
            byte[] buf = new byte[64 * 1024];
            long total = 0;
            int n;
            while ((n = in.read(buf)) > 0) {
                total += n;
                if (total > MAX) { os.close(); //noinspection ResultOfMethodCallIgnored
                    out.delete(); return null; }
                os.write(buf, 0, n);
            }
            return out;
        } catch (Exception e) {
            return null;
        }
    }

    /** Returns (and clears) anything shared before the web app was ready. */
    @PluginMethod
    public void takePending(PluginCall call) {
        JSObject res = new JSObject();
        res.put("item", pending == null ? JSObject.NULL : pending);
        pending = null;
        call.resolve(res);
    }

    @PluginMethod
    public void clear(PluginCall call) {
        pending = null;
        call.resolve();
    }
}
