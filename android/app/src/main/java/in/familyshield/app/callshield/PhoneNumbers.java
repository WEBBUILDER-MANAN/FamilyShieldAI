package in.familyshield.app.callshield;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * Phone number helpers shared by the call screening service. Must stay identical to src/lib/phone.ts:
 * numbers are normalised to E.164 (India as the default country) and matched by SHA-256 hex of that string.
 */
public final class PhoneNumbers {
    private PhoneNumbers() {}

    /** Returns E.164 ("+919876543210") or null when the input cannot be a real phone number. */
    public static String toE164(String raw) {
        if (raw == null) return null;
        String s = raw.trim();
        boolean plus = s.startsWith("+");
        String digits = s.replaceAll("[^0-9]", "");
        if (digits.isEmpty()) return null;
        String e164;
        if (plus) e164 = "+" + digits;
        else if (digits.startsWith("00")) e164 = "+" + digits.substring(2);
        else if (digits.length() == 10 && digits.charAt(0) >= '6') e164 = "+91" + digits;
        else if (digits.length() == 11 && digits.startsWith("0")) e164 = "+91" + digits.substring(1);
        else if (digits.length() == 12 && digits.startsWith("91")) e164 = "+" + digits;
        else return null;
        return e164.matches("^\\+[1-9][0-9]{6,14}$") ? e164 : null;
    }

    public static boolean isIndian(String e164) {
        return e164 != null && e164.startsWith("+91");
    }

    public static String sha256Hex(String value) {
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(64);
            for (byte b : hash) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** "+919000012345" → "+91 90000 12345" for display. */
    public static String pretty(String e164) {
        if (e164 != null && e164.startsWith("+91") && e164.length() == 13) {
            return "+91 " + e164.substring(3, 8) + " " + e164.substring(8);
        }
        return e164;
    }
}
