package in.familyshield.app.callshield;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class PhoneNumbersTest {
    @Test public void normalisesIndianFormats() {
        assertEquals("+919000012345", PhoneNumbers.toE164("+91 90000 12345"));
        assertEquals("+919000012345", PhoneNumbers.toE164("9000012345"));
        assertEquals("+919000012345", PhoneNumbers.toE164("09000012345"));
        assertEquals("+919000012345", PhoneNumbers.toE164("919000012345"));
        assertEquals("+919000012345", PhoneNumbers.toE164("0091-90000-12345"));
    }

    @Test public void keepsInternationalNumbers() {
        assertEquals("+923001234567", PhoneNumbers.toE164("+92 300 1234567"));
        assertEquals("+14155550100", PhoneNumbers.toE164("001 415 555 0100"));
    }

    @Test public void rejectsJunk() {
        assertNull(PhoneNumbers.toE164(""));
        assertNull(PhoneNumbers.toE164("12345"));
        assertNull(PhoneNumbers.toE164("unknown"));
        assertNull(PhoneNumbers.toE164(null));
    }

    @Test public void hashMatchesServerAndApp() {
        // Same value as encode(digest('+919000012345','sha256'),'hex') in Postgres and sha256Hex() in src/lib/phone.ts
        assertEquals(PhoneNumbers.sha256Hex("+919000012345"), PhoneNumbers.sha256Hex(PhoneNumbers.toE164("90000 12345")));
        assertEquals("0401676a4335b4c1289954c8de8ef2b2ee9ca7fd84e0dda26b67e1e5eeb6e22a", PhoneNumbers.sha256Hex("+919000012345"));
    }

    @Test public void prettyPrints() {
        assertEquals("+91 90000 12345", PhoneNumbers.pretty("+919000012345"));
    }
}
