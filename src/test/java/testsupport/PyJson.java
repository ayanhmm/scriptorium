package testsupport;

import java.util.Iterator;
import java.util.List;
import java.util.Map;

/**
 * JSON text exactly as Python's json.dumps writes it (", " and ": " between parts), so files the checks write are the same,
 * byte for byte, as the Python checks wrote them. ascii: every character above 127 as a \\u escape (json.dumps' default);
 * otherwise kept as it is (ensure_ascii=False, as storyfixtures.write_json wrote files).
 */
public final class PyJson {
    private PyJson() {}

    public static String dumps(Object v) { return dumps(v, true); }

    public static String dumps(Object v, boolean ascii) {
        StringBuilder b = new StringBuilder();
        put(b, v, ascii);
        return b.toString();
    }

    private static void put(StringBuilder b, Object v, boolean ascii) {
        if (v == null) b.append("null");
        else if (v instanceof String s) str(b, s, ascii);
        else if (v instanceof Boolean) b.append(((Boolean) v) ? "true" : "false");
        else if (v instanceof Double || v instanceof Float) {
            double d = ((Number) v).doubleValue();
            if (Double.isNaN(d)) b.append("NaN");
            else if (Double.isInfinite(d)) b.append(d > 0 ? "Infinity" : "-Infinity");
            else b.append(pyFloat(d));
        } else if (v instanceof Number n) b.append(n.longValue());
        else if (v instanceof Map<?, ?> m) {
            b.append('{');
            Iterator<? extends Map.Entry<?, ?>> it = m.entrySet().iterator();
            while (it.hasNext()) {
                Map.Entry<?, ?> e = it.next();
                str(b, String.valueOf(e.getKey()), ascii);
                b.append(": ");
                put(b, e.getValue(), ascii);
                if (it.hasNext()) b.append(", ");
            }
            b.append('}');
        } else if (v instanceof Iterable<?> l) {
            b.append('[');
            Iterator<?> it = l.iterator();
            while (it.hasNext()) {
                put(b, it.next(), ascii);
                if (it.hasNext()) b.append(", ");
            }
            b.append(']');
        } else if (v instanceof Object[] a) put(b, List.of(a), ascii);
        else str(b, String.valueOf(v), ascii);
    }

    /** A float as Python's repr writes it (1.5, 1e-05, 1e+16, 100.0). */
    static String pyFloat(double d) {
        if (d == Math.rint(d) && Math.abs(d) < 1e16) return (long) d + ".0";
        String s = Double.toString(d);   // 1.0E-5, 1.234E17
        int e = s.indexOf('E');
        if (e < 0) return s;
        String m = s.substring(0, e), x = s.substring(e + 1);
        if (m.endsWith(".0")) m = m.substring(0, m.length() - 2);
        int ex = Integer.parseInt(x);
        if (ex >= -4 && ex < 16) return new java.math.BigDecimal(s).toPlainString();
        return m + "e" + (ex < 0 ? "-" : "+") + (Math.abs(ex) < 10 ? "0" : "") + Math.abs(ex);
    }

    private static final char[] HEX = "0123456789abcdef".toCharArray();

    private static void hex4(StringBuilder b, char c) {
        b.append('\\').append('u').append(HEX[c >> 12 & 15]).append(HEX[c >> 8 & 15]).append(HEX[c >> 4 & 15]).append(HEX[c & 15]);
    }

    private static void str(StringBuilder b, String s, boolean ascii) {
        b.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"' -> b.append("\\\"");
                case '\\' -> b.append("\\\\");
                case '\n' -> b.append("\\n");
                case '\r' -> b.append("\\r");
                case '\t' -> b.append("\\t");
                case '\b' -> b.append("\\b");
                case '\f' -> b.append("\\f");
                default -> {
                    if (c < 0x20 || (ascii && c > 127)) hex4(b, c);
                    else b.append(c);
                }
            }
        }
        b.append('"');
    }
}
