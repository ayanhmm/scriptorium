package scriptorium.util;

import java.security.SecureRandom;
import java.util.HexFormat;

/** Random names that can't be guessed: lock tokens, picture names. */
public final class Ids {
    private Ids() {}

    private static final SecureRandom RANDOM = new SecureRandom();

    /** This many random bytes, written in hex. */
    public static String hex(int bytes) {
        byte[] b = new byte[bytes];
        RANDOM.nextBytes(b);
        return HexFormat.of().formatHex(b);
    }
}
