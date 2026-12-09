package in.familyshield.app.appsafety;

import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.InstallSourceInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.text.TextUtils;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * App Safety: reads facts about apps on this phone so the app can point out risky ones.
 * Only apps visible through the <queries> in AndroidManifest.xml are seen (apps with a launcher icon,
 * accessibility services and device admins); it does not use QUERY_ALL_PACKAGES. Nothing leaves the phone:
 * scoring happens in src/lib/appRisk.ts on the device.
 */
@CapacitorPlugin(name = "AppSafety")
public class AppSafetyPlugin extends Plugin {

    /** Permissions worth explaining to a family member. Only these are reported. */
    private static final String[] WATCHED = {
        "android.permission.READ_SMS", "android.permission.RECEIVE_SMS", "android.permission.SEND_SMS",
        "android.permission.READ_CALL_LOG", "android.permission.READ_CONTACTS", "android.permission.RECORD_AUDIO",
        "android.permission.CAMERA", "android.permission.ACCESS_FINE_LOCATION", "android.permission.READ_PHONE_STATE",
        "android.permission.CALL_PHONE", "android.permission.ANSWER_PHONE_CALLS",
        "android.permission.SYSTEM_ALERT_WINDOW", "android.permission.REQUEST_INSTALL_PACKAGES",
        "android.permission.BIND_ACCESSIBILITY_SERVICE", "android.permission.BIND_DEVICE_ADMIN",
        "android.permission.BIND_NOTIFICATION_LISTENER_SERVICE", "android.permission.MANAGE_EXTERNAL_STORAGE",
        "android.permission.READ_MEDIA_IMAGES", "android.permission.QUERY_ALL_PACKAGES",
        "android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION",
    };

    private PackageManager pm() {
        return getContext().getPackageManager();
    }

    private static Set<String> packagesOf(String colonList) {
        Set<String> out = new HashSet<>();
        if (TextUtils.isEmpty(colonList)) return out;
        for (String s : colonList.split(":")) {
            ComponentName c = ComponentName.unflattenFromString(s);
            if (c != null) out.add(c.getPackageName());
        }
        return out;
    }

    private String installerOf(String pkg) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                InstallSourceInfo info = pm().getInstallSourceInfo(pkg);
                return info.getInstallingPackageName();
            }
            //noinspection deprecation
            return pm().getInstallerPackageName(pkg);
        } catch (Exception e) {
            return null;
        }
    }

    private JSObject describe(PackageInfo p, boolean granted) {
        JSObject o = new JSObject();
        ApplicationInfo ai = p.applicationInfo;
        o.put("packageName", p.packageName);
        o.put("label", ai != null ? String.valueOf(ai.loadLabel(pm())) : p.packageName);
        o.put("versionName", p.versionName);
        o.put("system", ai != null && (ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0);
        o.put("firstInstallTime", p.firstInstallTime);
        o.put("targetSdk", ai != null ? ai.targetSdkVersion : 0);
        JSArray perms = new JSArray();
        if (p.requestedPermissions != null) {
            for (int i = 0; i < p.requestedPermissions.length; i++) {
                String perm = p.requestedPermissions[i];
                boolean isGranted = !granted || (p.requestedPermissionsFlags != null
                    && (p.requestedPermissionsFlags[i] & PackageInfo.REQUESTED_PERMISSION_GRANTED) != 0);
                for (String w : WATCHED) if (w.equals(perm) && isGranted) perms.put(perm.substring(perm.lastIndexOf('.') + 1));
            }
        }
        // Services that ask for these bind permissions show what an app can become (accessibility, admin, listener).
        if (p.services != null) {
            for (android.content.pm.ServiceInfo s : p.services) {
                if ("android.permission.BIND_ACCESSIBILITY_SERVICE".equals(s.permission)) perms.put("declares_accessibility_service");
                if ("android.permission.BIND_NOTIFICATION_LISTENER_SERVICE".equals(s.permission)) perms.put("declares_notification_listener");
            }
        }
        o.put("permissions", perms);
        return o;
    }

    @PluginMethod
    public void scanApps(PluginCall call) {
        Context ctx = getContext();
        new Thread(() -> {
            try {
                Set<String> launchable = new HashSet<>();
                Intent launcher = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
                for (ResolveInfo r : pm().queryIntentActivities(launcher, 0)) launchable.add(r.activityInfo.packageName);
                Set<String> pkgs = new HashSet<>(launchable);
                for (ResolveInfo r : pm().queryIntentServices(new Intent("android.accessibilityservice.AccessibilityService"), PackageManager.GET_META_DATA)) {
                    pkgs.add(r.serviceInfo.packageName);
                }
                for (ResolveInfo r : pm().queryBroadcastReceivers(new Intent(android.app.admin.DeviceAdminReceiver.ACTION_DEVICE_ADMIN_ENABLED), 0)) {
                    pkgs.add(r.activityInfo.packageName);
                }
                Set<String> accessibilityOn = packagesOf(Settings.Secure.getString(ctx.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES));
                Set<String> listenersOn = packagesOf(Settings.Secure.getString(ctx.getContentResolver(), "enabled_notification_listeners"));
                Set<String> adminsOn = new HashSet<>();
                DevicePolicyManager dpm = (DevicePolicyManager) ctx.getSystemService(Context.DEVICE_POLICY_SERVICE);
                List<ComponentName> admins = dpm != null ? dpm.getActiveAdmins() : null;
                if (admins != null) for (ComponentName c : admins) adminsOn.add(c.getPackageName());


                JSArray apps = new JSArray();
                int flags = PackageManager.GET_PERMISSIONS | PackageManager.GET_SERVICES;
                for (String pkg : pkgs) {
                    if (pkg.equals(ctx.getPackageName())) continue;
                    try {
                        PackageInfo p = pm().getPackageInfo(pkg, flags);
                        JSObject o = describe(p, true);
                        o.put("installer", installerOf(pkg));
                        o.put("accessibilityEnabled", accessibilityOn.contains(pkg));
                        o.put("notificationAccess", listenersOn.contains(pkg));
                        o.put("deviceAdmin", adminsOn.contains(pkg));
                        o.put("hasLauncherIcon", launchable.contains(pkg));
                        apps.put(o);
                    } catch (PackageManager.NameNotFoundException ignored) {
                        // Uninstalled while scanning.
                    }
                }
                JSObject res = new JSObject();
                res.put("apps", apps);
                res.put("sdk", Build.VERSION.SDK_INT);
                call.resolve(res);
            } catch (Exception e) {
                call.reject("Could not read the list of apps: " + e.getMessage());
            }
        }).start();
    }

    /** Opens Android's own page for an app, where the user can uninstall it or remove permissions. */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        String pkg = call.getString("packageName");
        if (pkg == null || pkg.isEmpty()) { call.reject("Missing app"); return; }
        Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(i);
        call.resolve();
    }

    /** Lets the user pick an APK file (e.g. one sent on WhatsApp) and reads what it would ask for. It is never installed. */
    @PluginMethod
    public void pickApk(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "application/vnd.android.package-archive", "application/octet-stream" });
        startActivityForResult(call, i, "onApkPicked");
    }

    @ActivityCallback
    private void onApkPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getData() == null || result.getData().getData() == null) { call.reject("cancelled", "cancelled"); return; }
        Uri uri = result.getData().getData();
        new Thread(() -> {
            File tmp = new File(getContext().getCacheDir(), "apk-check-" + System.nanoTime() + ".apk");
            try {
                MessageDigest sha = MessageDigest.getInstance("SHA-256");
                long size = 0;
                try (InputStream in = getContext().getContentResolver().openInputStream(uri); FileOutputStream out = new FileOutputStream(tmp)) {
                    if (in == null) throw new Exception("unreadable");
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        size += n;
                        if (size > 300L * 1024 * 1024) throw new Exception("too_large");
                        sha.update(buf, 0, n);
                        out.write(buf, 0, n);
                    }
                }
                PackageInfo p = pm().getPackageArchiveInfo(tmp.getAbsolutePath(), PackageManager.GET_PERMISSIONS | PackageManager.GET_SERVICES);
                if (p == null) { call.reject("This file is not a valid Android app (APK).", "not_apk"); return; }
                if (p.applicationInfo != null) {
                    p.applicationInfo.sourceDir = tmp.getAbsolutePath();
                    p.applicationInfo.publicSourceDir = tmp.getAbsolutePath();
                }
                JSObject o = describe(p, false);
                StringBuilder hex = new StringBuilder();
                for (byte b : sha.digest()) hex.append(String.format("%02x", b));
                o.put("sha256", hex.toString());
                o.put("size", size);
                boolean installed;
                try { pm().getPackageInfo(p.packageName, 0); installed = true; } catch (PackageManager.NameNotFoundException e) { installed = false; }
                o.put("alreadyInstalled", installed);
                call.resolve(o);
            } catch (Exception e) {
                call.reject("too_large".equals(e.getMessage()) ? "This file is larger than 300 MB." : "The file could not be read.");
            } finally {
                //noinspection ResultOfMethodCallIgnored
                tmp.delete();
            }
        }).start();
    }
}
