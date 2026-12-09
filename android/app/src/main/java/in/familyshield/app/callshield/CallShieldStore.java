package in.familyshield.app.callshield;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * On-device data for Call Shield. Everything here stays on the phone:
 *  - the downloaded list of reported-number hashes ("hash,reports,family,category" per line),
 *  - the user's options,
 *  - the last 20 calls that were flagged (so the user can report them or alert family later).
 */
public final class CallShieldStore {
    private static final String LIST_FILE = "callshield_numbers.txt";
    private static final String PREFS = "callshield";
    private static final int MAX_FLAGGED = 20;

    public static final class Match {
        public final int reports;
        public final boolean family;
        public final String category;
        Match(int reports, boolean family, String category) {
            this.reports = reports;
            this.family = family;
            this.category = category;
        }
    }

    private final Context ctx;

    public CallShieldStore(Context ctx) {
        this.ctx = ctx.getApplicationContext();
    }

    private SharedPreferences prefs() {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    public synchronized void saveList(String lines, long updatedAt) throws Exception {
        File tmp = new File(ctx.getFilesDir(), LIST_FILE + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(lines.getBytes(StandardCharsets.UTF_8));
        }
        if (!tmp.renameTo(new File(ctx.getFilesDir(), LIST_FILE))) throw new IllegalStateException("Could not save list");
        int count = lines.isEmpty() ? 0 : lines.split("\n").length;
        prefs().edit().putLong("listUpdatedAt", updatedAt).putInt("listSize", count).apply();
    }

    /** Streams the list file and returns the entry for this hash, or null. */
    public synchronized Match find(String hash) {
        File f = new File(ctx.getFilesDir(), LIST_FILE);
        if (!f.exists()) return null;
        try (BufferedReader r = new BufferedReader(new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8))) {
            String line;
            while ((line = r.readLine()) != null) {
                if (!line.startsWith(hash)) continue;
                String[] p = line.split(",", 4);
                if (p.length < 4 || !p[0].equals(hash)) continue;
                return new Match(Integer.parseInt(p[1]), "1".equals(p[2]), p[3]);
            }
        } catch (Exception ignored) {
            // A damaged list must never break incoming calls.
        }
        return null;
    }

    public long listUpdatedAt() { return prefs().getLong("listUpdatedAt", 0); }
    public int listSize() { return prefs().getInt("listSize", 0); }

    public boolean warnInternational() { return prefs().getBoolean("warnInternational", true); }
    public boolean silenceFamilyReported() { return prefs().getBoolean("silenceFamilyReported", false); }

    public void setOptions(Boolean warnInternational, Boolean silenceFamilyReported) {
        SharedPreferences.Editor e = prefs().edit();
        if (warnInternational != null) e.putBoolean("warnInternational", warnInternational);
        if (silenceFamilyReported != null) e.putBoolean("silenceFamilyReported", silenceFamilyReported);
        e.apply();
    }

    public synchronized void addFlagged(String e164, String verdict, int reports, String category) {
        try {
            JSONArray old = flagged();
            JSONArray next = new JSONArray();
            JSONObject o = new JSONObject();
            o.put("number", e164);
            o.put("verdict", verdict);
            o.put("reports", reports);
            o.put("category", category == null ? "" : category);
            o.put("at", System.currentTimeMillis());
            next.put(o);
            for (int i = 0; i < old.length() && next.length() < MAX_FLAGGED; i++) next.put(old.get(i));
            prefs().edit().putString("flagged", next.toString()).apply();
        } catch (Exception ignored) {
            // best effort
        }
    }

    public synchronized JSONArray flagged() {
        try {
            return new JSONArray(prefs().getString("flagged", "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public synchronized void clearFlagged() {
        prefs().edit().remove("flagged").apply();
    }
}
