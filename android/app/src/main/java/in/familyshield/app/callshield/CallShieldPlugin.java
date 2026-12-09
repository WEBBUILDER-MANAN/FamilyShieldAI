package in.familyshield.app.callshield;

import android.app.role.RoleManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

/** JavaScript bridge for Call Shield (see src/lib/callShield.ts). */
@CapacitorPlugin(name = "CallShield")
public class CallShieldPlugin extends Plugin {

    private CallShieldStore store() {
        return new CallShieldStore(getContext());
    }

    private static boolean supported() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q;
    }

    private JSObject status() {
        JSObject o = new JSObject();
        CallShieldStore s = store();
        boolean held = false;
        if (supported()) {
            RoleManager rm = (RoleManager) getContext().getSystemService(Context.ROLE_SERVICE);
            held = rm != null && rm.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING) && rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING);
        }
        o.put("supported", supported());
        o.put("enabled", held);
        o.put("notificationsEnabled", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        o.put("listSize", s.listSize());
        o.put("listUpdatedAt", s.listUpdatedAt());
        o.put("warnInternational", s.warnInternational());
        o.put("silenceFamilyReported", s.silenceFamilyReported());
        return o;
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        call.resolve(status());
    }

    /** Shows Android's own dialog: "Set FamilyShield AI as your default caller ID & spam app?" */
    @PluginMethod
    public void requestEnable(PluginCall call) {
        if (!supported()) {
            call.reject("Call Shield needs Android 10 or newer.", "unsupported");
            return;
        }
        RoleManager rm = (RoleManager) getContext().getSystemService(Context.ROLE_SERVICE);
        if (rm == null || !rm.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
            call.reject("This phone does not allow caller ID apps.", "unavailable");
            return;
        }
        if (rm.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) {
            call.resolve(status());
            return;
        }
        startActivityForResult(call, rm.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING), "onRoleResult");
    }

    @ActivityCallback
    private void onRoleResult(PluginCall call, ActivityResult result) {
        if (call != null) call.resolve(status());
    }

    /** Turning it off is done in Android settings (Default apps → Caller ID & spam app). */
    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (Exception e) {
            getContext().startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }

    @PluginMethod
    public void setList(PluginCall call) {
        String lines = call.getString("lines", "");
        Long updatedAt = call.getLong("updatedAt", System.currentTimeMillis());
        if (lines.length() > 3_000_000) {
            call.reject("List too large");
            return;
        }
        try {
            store().saveList(lines, updatedAt);
            call.resolve(status());
        } catch (Exception e) {
            call.reject("Could not save the scam number list.");
        }
    }

    @PluginMethod
    public void setOptions(PluginCall call) {
        store().setOptions(call.getBoolean("warnInternational"), call.getBoolean("silenceFamilyReported"));
        call.resolve(status());
    }

    @PluginMethod
    public void getFlaggedCalls(PluginCall call) {
        JSONArray arr = store().flagged();
        JSObject o = new JSObject();
        try {
            o.put("calls", new JSArray(arr.toString()));
        } catch (Exception e) {
            o.put("calls", new JSArray());
        }
        call.resolve(o);
    }

    @PluginMethod
    public void clearFlaggedCalls(PluginCall call) {
        store().clearFlagged();
        call.resolve();
    }
}
