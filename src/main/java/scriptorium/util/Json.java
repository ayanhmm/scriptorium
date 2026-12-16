package scriptorium.util;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * JSON in and out, with no library. Objects are {@link LinkedHashMap}s (their order kept), arrays {@link ArrayList}s,
 * whole numbers {@link Long}s, other numbers {@link Double}s, and true, false and null as themselves.
 */
public final class Json {
    private Json() {}

    /** Thrown for text that is not JSON. */
    public static final class Bad extends Exception {
        private static final long serialVersionUID = 1L;
        Bad(String why, int at) { super(why + " at " + at); }
    }

    // ----- reading

    public static Object parse(String text) throws Bad {
        Reader r = new Reader(text);
        r.space();
        Object v = r.value(0);
        r.space();
        if (r.i != text.length()) throw new Bad("text after the value", r.i);
        return v;
    }

    /** The text as an object, or null when it is not JSON or not an object. */
    @SuppressWarnings("unchecked")
    public static Map<String, Object> object(String text) {
        if (text == null) return null;
        try {
            Object v = parse(text);
            return v instanceof Map ? (Map<String, Object>) v : null;
        } catch (Bad | NumberFormatException e) {   // (review 2026-12-09 #16: never an exception for text that isn't JSON)
            return null;
        }
    }

    private static final class Reader {
        final String s;
        int i;

        Reader(String s) { this.s = s; }

        void space() {
            while (i < s.length()) {
                char c = s.charAt(i);
                if (c == ' ' || c == '\t' || c == '\n' || c == '\r') i++;
                else break;
            }
        }

        Object value(int depth) throws Bad {
            if (depth > 512) throw new Bad("nested too deeply", i);
            if (i >= s.length()) throw new Bad("unexpected end", i);
            char c = s.charAt(i);
            switch (c) {
                case '{': return obj(depth);
                case '[': return arr(depth);
                case '"': return str();
                case 't': word("true"); return Boolean.TRUE;
                case 'f': word("false"); return Boolean.FALSE;
                case 'n': word("null"); return null;
                default:
                    if (c == '-' || (c >= '0' && c <= '9')) return num();
                    throw new Bad("unexpected '" + c + "'", i);
            }
        }

        void word(String w) throws Bad {
            if (!s.startsWith(w, i)) throw new Bad("expected " + w, i);
            i += w.length();
        }

        Map<String, Object> obj(int depth) throws Bad {
            Map<String, Object> m = new LinkedHashMap<>();
            i++;
            space();
            if (i < s.length() && s.charAt(i) == '}') { i++; return m; }
            while (true) {
                space();
                if (i >= s.length() || s.charAt(i) != '"') throw new Bad("expected a name", i);
                String k = str();
                space();
                if (i >= s.length() || s.charAt(i) != ':') throw new Bad("expected ':'", i);
                i++;
                space();
                m.put(k, value(depth + 1));
                space();
                if (i >= s.length()) throw new Bad("unexpected end", i);
                char c = s.charAt(i++);
                if (c == '}') return m;
                if (c != ',') throw new Bad("expected ',' or '}'", i - 1);
            }
        }

        List<Object> arr(int depth) throws Bad {
            List<Object> a = new ArrayList<>();
            i++;
            space();
            if (i < s.length() && s.charAt(i) == ']') { i++; return a; }
            while (true) {
                space();
                a.add(value(depth + 1));
                space();
                if (i >= s.length()) throw new Bad("unexpected end", i);
                char c = s.charAt(i++);
                if (c == ']') return a;
                if (c != ',') throw new Bad("expected ',' or ']'", i - 1);
            }
        }

        String str() throws Bad {
            i++;
            StringBuilder b = null;
            int start = i;
            while (true) {
                if (i >= s.length()) throw new Bad("unfinished text", i);
                char c = s.charAt(i);
                if (c == '"') {
                    String out = b == null ? s.substring(start, i) : b.append(s, start, i).toString();
                    i++;
                    return out;
                }
                if (c < 0x20) throw new Bad("a control character in text", i);
                if (c == '\\') {
                    if (b == null) b = new StringBuilder();
                    b.append(s, start, i);
                    i++;
                    if (i >= s.length()) throw new Bad("unfinished escape", i);
                    char e = s.charAt(i++);
                    switch (e) {
                        case '"': b.append('"'); break;
                        case '\\': b.append('\\'); break;
                        case '/': b.append('/'); break;
                        case 'b': b.append('\b'); break;
                        case 'f': b.append('\f'); break;
                        case 'n': b.append('\n'); break;
                        case 'r': b.append('\r'); break;
                        case 't': b.append('\t'); break;
                        case 'u':
                            if (i + 4 > s.length()) throw new Bad("short \\u escape", i);
                            int code = 0;
                            for (int k = i; k < i + 4; k++) {   // four hex digits, nothing else (review 2026-12-09 #16: a sign was let through)
                                int dgt = Character.digit(s.charAt(k), 16);
                                if (dgt < 0 || s.charAt(k) > 'f') throw new Bad("bad \\u escape", i);
                                code = code * 16 + dgt;
                            }
                            b.append((char) code);
                            i += 4;
                            break;
                        default: throw new Bad("bad escape", i - 1);
                    }
                    start = i;
                } else {
                    i++;
                }
            }
        }

        private static boolean digit(char c) { return c >= '0' && c <= '9'; }   // (review 2026-12-09 #16: only 0-9, as JSON says; any script's digits were taken)

        Object num() throws Bad {
            int start = i;
            if (s.charAt(i) == '-') i++;
            if (i >= s.length() || !digit(s.charAt(i))) throw new Bad("bad number", start);
            if (s.charAt(i) == '0') i++;
            else while (i < s.length() && digit(s.charAt(i))) i++;
            boolean whole = true;
            if (i < s.length() && s.charAt(i) == '.') {
                whole = false;
                i++;
                if (i >= s.length() || !digit(s.charAt(i))) throw new Bad("bad number", start);
                while (i < s.length() && digit(s.charAt(i))) i++;
            }
            if (i < s.length() && (s.charAt(i) == 'e' || s.charAt(i) == 'E')) {
                whole = false;
                i++;
                if (i < s.length() && (s.charAt(i) == '+' || s.charAt(i) == '-')) i++;
                if (i >= s.length() || !digit(s.charAt(i))) throw new Bad("bad number", start);
                while (i < s.length() && digit(s.charAt(i))) i++;
            }
            String t = s.substring(start, i);
            if (whole) {
                try {
                    return Long.parseLong(t);
                } catch (NumberFormatException e) {
                    return Double.parseDouble(t);   // (too big for a long)
                }
            }
            return Double.parseDouble(t);
        }
    }

    // ----- writing

    /** The value as JSON text, with every character that isn't plain ASCII written as \\u escapes (as Python's json.dumps does). */
    public static String write(Object v) { return write(v, true); }

    /** The value as JSON text; ascii: escape every character above 127 (otherwise kept as it is). "<" is always written as \\u003c, so the text is safe inside a page's script. */
    public static String write(Object v, boolean ascii) {
        StringBuilder b = new StringBuilder();
        put(b, v, ascii, true);
        return b.toString();
    }

    /** The value as JSON text for a file: every character as it is ("<" too), as the other versions write story files. */
    public static String file(Object v) {
        StringBuilder b = new StringBuilder();
        put(b, v, false, false);
        return b.toString();
    }

    private static void put(StringBuilder b, Object v, boolean ascii, boolean safe) {
        if (v == null) b.append("null");
        else if (v instanceof String) str(b, (String) v, ascii, safe);
        else if (v instanceof Boolean) b.append(v);
        else if (v instanceof Double || v instanceof Float) {
            double d = ((Number) v).doubleValue();
            if (Double.isNaN(d) || Double.isInfinite(d)) b.append("null");
            else if (d == Math.rint(d) && Math.abs(d) < 1e15) b.append((long) d).append(".0");
            else b.append(d);
        } else if (v instanceof Number) b.append(((Number) v).longValue());
        else if (v instanceof Map) {
            b.append('{');
            Iterator<? extends Map.Entry<?, ?>> it = ((Map<?, ?>) v).entrySet().iterator();
            while (it.hasNext()) {
                Map.Entry<?, ?> e = it.next();
                str(b, String.valueOf(e.getKey()), ascii, safe);
                b.append(": ");
                put(b, e.getValue(), ascii, safe);
                if (it.hasNext()) b.append(", ");
            }
            b.append('}');
        } else if (v instanceof Iterable) {
            b.append('[');
            Iterator<?> it = ((Iterable<?>) v).iterator();
            while (it.hasNext()) {
                put(b, it.next(), ascii, safe);
                if (it.hasNext()) b.append(", ");
            }
            b.append(']');
        } else if (v instanceof Object[]) {
            put(b, java.util.Arrays.asList((Object[]) v), ascii, safe);
        } else str(b, String.valueOf(v), ascii, safe);
    }

    private static void str(StringBuilder b, String s, boolean ascii, boolean safe) {
        b.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"': b.append("\\\""); break;
                case '\\': b.append("\\\\"); break;
                case '\n': b.append("\\n"); break;
                case '\r': b.append("\\r"); break;
                case '\t': b.append("\\t"); break;
                case '\b': b.append("\\b"); break;
                case '\f': b.append("\\f"); break;
                default:
                    boolean lineSep = c == 0x2028 || c == 0x2029;   // (they end a line inside a page's script)
                    boolean lone = Character.isHighSurrogate(c) ? !(i + 1 < s.length() && Character.isLowSurrogate(s.charAt(i + 1)))
                        : Character.isLowSurrogate(c) && !(i > 0 && Character.isHighSurrogate(s.charAt(i - 1)));   // half of a character (an emoji cut in two): written as an escape, never turned into "?" (review 2026-12-09 #16)
                    if (c < 0x20 || (ascii && c > 126) || (safe && (c == '<' || lineSep)) || lone) b.append(String.format("\\u%04x", (int) c));
                    else b.append(c);
            }
        }
        b.append('"');
    }

    // ----- small helpers for reading what came in

    @SuppressWarnings("unchecked")
    public static Map<String, Object> map(Object v) { return v instanceof Map ? (Map<String, Object>) v : null; }

    @SuppressWarnings("unchecked")
    public static List<Object> list(Object v) { return v instanceof List ? (List<Object>) v : null; }

    public static String str(Object v) { return v instanceof String ? (String) v : null; }

    /** The value as a list, or an empty one. */
    public static List<Object> listOrEmpty(Object v) { return v instanceof List ? list(v) : List.of(); }

    public static boolean truthy(Object v) {
        if (v == null || Boolean.FALSE.equals(v)) return false;
        if (v instanceof String) return !((String) v).isEmpty();
        if (v instanceof Number) return ((Number) v).doubleValue() != 0;
        if (v instanceof Map) return !((Map<?, ?>) v).isEmpty();
        if (v instanceof List) return !((List<?>) v).isEmpty();
        return true;
    }
}
