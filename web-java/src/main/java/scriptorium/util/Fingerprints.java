package scriptorium.util;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/** A version of a file is known by its fingerprint. */
public final class Fingerprints {
    private Fingerprints() {}

    /** The first 16 hex digits of the SHA-256 of the exact bytes (every version works it out the same way). */
    public static String of(byte[] data) {
        try {
            byte[] h = MessageDigest.getInstance("SHA-256").digest(data);
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < 8; i++) b.append(String.format("%02x", h[i]));
            return b.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    public static String of(String text) { return of(text.getBytes(StandardCharsets.UTF_8)); }
}
