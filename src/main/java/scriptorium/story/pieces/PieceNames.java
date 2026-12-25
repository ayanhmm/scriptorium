package scriptorium.story.pieces;

import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

/** The name of the file one thing is kept in: "char:Mira" is char--Mira.json. The same names as the page's pieceName makes. */
public final class PieceNames {
    private static final Pattern PLAIN = Pattern.compile("[A-Za-z0-9_-]{1,20}");
    private static final int LONGEST = 180;

    private PieceNames() {}

    public static String of(String key) {
        int at = key.indexOf(':');
        String id = key.substring(at + 1), name = PLAIN.matcher(id).matches() ? id : encoded(id);
        return key.substring(0, at) + "--" + (name.length() > LONGEST ? "x." + mark(id) : name) + ".json";
    }

    private static String encoded(String id) {
        StringBuilder b = new StringBuilder();
        for (byte x : id.getBytes(StandardCharsets.UTF_8)) {
            int c = x & 0xff;
            if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '-') b.append((char) c);
            else b.append(String.format("%%%02X", c));
        }
        return b.toString();
    }

    /** A name too long for a file once encoded goes by its own small hash (FNV-1a, twice). */
    private static String mark(String id) {
        int a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
        for (int i = 0; i < id.length(); i++) {
            a = (a ^ id.charAt(i)) * 0x01000193;
            b = (b ^ id.charAt(i)) * (0x01000193 + 0x1000);
        }
        return String.format("%08x%08x", a, b);
    }
}
