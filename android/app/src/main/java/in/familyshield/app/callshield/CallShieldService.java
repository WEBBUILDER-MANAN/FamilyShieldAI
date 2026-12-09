package in.familyshield.app.callshield;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.telecom.Call;
import android.telecom.CallScreeningService;
import androidx.annotation.RequiresApi;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import in.familyshield.app.MainActivity;
import in.familyshield.app.R;

/**
 * Call Shield. Android calls this for incoming calls from numbers that are NOT in the user's contacts, once the
 * user has chosen FamilyShield as their "Caller ID & spam" app. It only sees the caller's number: never the call
 * audio, contacts or call log. Matching happens on the phone; the number is never sent anywhere.
 * Calls are always allowed to ring, unless the user opted in to silencing numbers their own family reported.
 */
@RequiresApi(api = Build.VERSION_CODES.Q)
public class CallShieldService extends CallScreeningService {
    static final String CHANNEL = "fs_calls";

    @Override
    public void onScreenCall(Call.Details details) {
        CallResponse allow = new CallResponse.Builder().build();
        try {
            if (details.getCallDirection() != Call.Details.DIRECTION_INCOMING || details.getHandle() == null) {
                respondToCall(details, allow);
                return;
            }
            String e164 = PhoneNumbers.toE164(details.getHandle().getSchemeSpecificPart());
            if (e164 == null) {
                respondToCall(details, allow);
                return;
            }
            CallShieldStore store = new CallShieldStore(this);
            CallShieldStore.Match match = store.find(PhoneNumbers.sha256Hex(e164));

            if (match != null) {
                boolean silence = match.family && store.silenceFamilyReported();
                respondToCall(details, silence ? new CallResponse.Builder().setSilenceCall(true).build() : allow);
                String who = match.family ? "your family" : match.reports + " FamilyShield users";
                store.addFlagged(e164, match.family ? "family_reported" : "reported", match.reports, match.category);
                notify(e164, "Possible scam call", PhoneNumbers.pretty(e164) + " was reported by " + who + " as " + label(match.category) + ".",
                    "Don't share OTPs, PINs or pay anything. Real police, CBI and banks never ask for money on a call. If unsure, hang up and call back on an official number.");
                return;
            }
            respondToCall(details, allow);
            if (!PhoneNumbers.isIndian(e164) && store.warnInternational()) {
                store.addFlagged(e164, "international", 0, "");
                notify(e164, "International call", PhoneNumbers.pretty(e164) + " is calling from outside India.",
                    "Indian police, CBI, courier companies and banks don't call from foreign numbers. Be careful if the caller claims to be one.");
            }
        } catch (Exception e) {
            // Never block or delay a call because of an error here.
            try { respondToCall(details, allow); } catch (Exception ignored) { }
        }
    }

    private static String label(String category) {
        switch (category == null ? "" : category) {
            case "digital_arrest": return "a fake police / “digital arrest” scam";
            case "impersonation": return "an impersonation scam";
            case "kyc_bank": return "a fake bank or KYC call";
            case "investment": return "an investment scam";
            case "job": return "a fake job offer";
            case "sextortion": return "a blackmail scam";
            default: return "a scam";
        }
    }

    private void notify(String e164, String title, String text, String advice) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Call warnings", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Warnings while an unknown number is calling");
            nm.createNotificationChannel(ch);
        }
        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) return;
        Intent open = new Intent(Intent.ACTION_VIEW, Uri.parse("in.familyshield.app://calls/flagged"), this, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, e164.hashCode(), open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_shield)
            .setColor(0xFFBA1A1A)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text + "\n" + advice))
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setAutoCancel(true)
            .setContentIntent(pi);
        try {
            NotificationManagerCompat.from(this).notify(e164.hashCode(), b.build());
        } catch (SecurityException ignored) {
            // notification permission withdrawn
        }
    }
}
