package scriptorium.util;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Pattern;

/**
 * Text, numbers and JSON exactly as JavaScript has them. Story files were always written by the page (JSON.stringify with
 * one space), so the server writes them the same to the byte: a story is never rewritten just because Java saved it.
 */
public final class Js {
    /** What JavaScript calls spaces (more than Java does), for a pattern: to put between [ and ], and as it is. */
    public static final String SPACES = "\\s\\u000b\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000\\ufeff", SPACE = "[" + SPACES + "]";
    private static final Pattern ENDS = Pattern.compile("\\A" + SPACE + "+|" + SPACE + "+\\z");
    private static final Pattern INDEX = Pattern.compile("0|[1-9][0-9]{0,9}");
    private static final double WHOLE = 9007199254740992.0;
    private static final long LAST_INDEX = 4294967294L;

    private Js() {}

    public static String trim(String s) { return ENDS.matcher(s).replaceAll(""); }

    /** Nothing but spaces. */
    public static boolean blank(String s) { return s.isBlank() || trim(s).isEmpty(); }

    /** if (v): an empty list or object counts as something, unlike {@link Json#truthy}. */
    public static boolean truthy(Object v) { return v instanceof Number n ? n.doubleValue() != 0 : v != null && !v.equals("") && !v.equals(false); }

    /** s.slice(0, n). */
    public static String cut(String s, int n) { return s.length() <= n ? s : s.substring(0, n); }

    /** A number JavaScript would call finite. */
    public static boolean finite(Object v) { return v instanceof Number n && Double.isFinite(n.doubleValue()); }

    public static boolean whole(Object v) { return finite(v) && ((Number) v).doubleValue() % 1 == 0; }

    /** The number as this program keeps numbers: whole ones as Long. */
    public static Number number(double d) { return d % 1 == 0 && Math.abs(d) < WHOLE ? (Number) (long) d : (Number) d; }

    /** String(v) of a text or a number; null for anything else. */
    public static String key(Object v) { return v instanceof String s ? s : v instanceof Number n ? text(n) : null; }

    /** String(v), for a value of any kind put into a sentence. */
    public static String string(Object v) {
        if (v instanceof List<?> l) return String.join(",", l.stream().map(x -> x == null ? "" : string(x)).toList());
        return v instanceof Map ? "[object Object]" : v instanceof Number n ? text(n) : String.valueOf(v);
    }

    /** A number as JavaScript writes it: 2, 0.5, 1e-7. */
    public static String text(Number n) {
        if (n instanceof Long || n instanceof Integer) return n.toString();
        double d = n.doubleValue(), size = Math.abs(d);
        if (!Double.isFinite(d)) return "null";
        if (d == 0) return "0";
        BigDecimal exact = new BigDecimal(Double.toString(d)).stripTrailingZeros();
        if (size >= 1e-6 && size < 1e21) return exact.toPlainString();
        String digits = exact.unscaledValue().abs().toString();
        int power = digits.length() - 1 - exact.scale();
        return (d < 0 ? "-" : "") + digits.charAt(0) + (digits.length() > 1 ? "." + digits.substring(1) : "") + "e" + (power < 0 ? "-" : "+") + Math.abs(power);
    }

    /** An object's names in JavaScript's order: whole numbers first, by size, then the others as they were put in. */
    public static List<String> names(Map<String, Object> o) {
        TreeMap<Long, String> numbers = new TreeMap<>();
        for (String k : o.keySet()) if (INDEX.matcher(k).matches() && Long.parseLong(k) <= LAST_INDEX) numbers.put(Long.parseLong(k), k);
        if (numbers.isEmpty()) return new ArrayList<>(o.keySet());
        List<String> out = new ArrayList<>(numbers.values());
        for (String k : o.keySet()) if (!INDEX.matcher(k).matches() || Long.parseLong(k) > LAST_INDEX) out.add(k);
        return out;
    }

    /** JSON.stringify(v). */
    public static String json(Object v) {
        StringBuilder b = new StringBuilder();
        put(b, v, -1);
        return b.toString();
    }

    /** JSON.stringify(v, null, 1): how every file of a story is written. */
    public static String file(Object v) {
        StringBuilder b = new StringBuilder();
        put(b, v, 0);
        return b.toString();
    }

    private static void put(StringBuilder b, Object v, int depth) {
        int in = depth < 0 ? depth : depth + 1;
        if (v instanceof Number n) b.append(text(n));
        else if (v instanceof Map<?, ?>) {
            Map<String, Object> o = Json.map(v);
            b.append('{');
            String gap = "";
            for (String k : names(o)) {
                line(b.append(gap), in);
                quote(b, k);
                b.append(depth < 0 ? ":" : ": ");
                put(b, o.get(k), in);
                gap = ",";
            }
            if (!o.isEmpty()) line(b, depth);
            b.append('}');
        } else if (v instanceof List<?> l) {
            b.append('[');
            String gap = "";
            for (Object x : l) {
                line(b.append(gap), in);
                put(b, x, in);
                gap = ",";
            }
            if (!l.isEmpty()) line(b, depth);
            b.append(']');
        } else if (v instanceof String s) quote(b, s);
        else b.append(v);   // (true, false, null)
    }

    private static void line(StringBuilder b, int depth) {
        if (depth >= 0) b.append('\n').repeat(" ", depth);
    }

    private static void quote(StringBuilder b, String s) {
        b.append(Json.file(s));   // (the same escapes: a quote, a backslash, control characters, and half of a cut character)
    }
}
