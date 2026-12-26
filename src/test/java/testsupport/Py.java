package testsupport;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Small Python ways the checks were written in (truthiness, a deep copy, a dict made in place, str.split, str.strip), so the Java checks read and behave as the Python ones did. */
public final class Py {
    private Py() {}

    /** Python's bool(v): None, False, 0, "", [] and {} are false. */
    public static boolean truthy(Object v) {
        if (v == null) return false;
        if (v instanceof Boolean b) return b;
        if (v instanceof Number n) return n.doubleValue() != 0;
        if (v instanceof String s) return !s.isEmpty();
        if (v instanceof Map<?, ?> m) return !m.isEmpty();
        if (v instanceof List<?> l) return !l.isEmpty();
        return true;
    }

    /** A deep copy of JSON-like values (maps keep their order). */
    @SuppressWarnings("unchecked")
    public static <T> T copy(T v) {
        if (v instanceof Map<?, ?> m) {
            Map<String, Object> out = new LinkedHashMap<>();
            m.forEach((k, x) -> out.put(String.valueOf(k), copy(x)));
            return (T) out;
        }
        if (v instanceof List<?> l) {
            List<Object> out = new ArrayList<>();
            for (Object x : l) out.add(copy(x));
            return (T) out;
        }
        return v;
    }

    /** A map made in place: map("a", 1, "b", 2), in that order; values may be null. */
    public static Map<String, Object> map(Object... kv) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i + 1 < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        return m;
    }

    public static List<Object> list(Object... items) { return new ArrayList<>(java.util.Arrays.asList(items)); }

    /** str.isspace() for one character. */
    public static boolean space(int c) { return Character.isWhitespace(c) || Character.isSpaceChar(c) || c == 0x85; }

    /** str.split(): the words between runs of white space. */
    public static List<String> split(String s) {
        List<String> out = new ArrayList<>();
        int i = 0, n = s.length();
        while (i < n) {
            while (i < n && space(s.charAt(i))) i++;
            int start = i;
            while (i < n && !space(s.charAt(i))) i++;
            if (i > start) out.add(s.substring(start, i));
        }
        return out;
    }

    /** str.strip(). */
    public static String strip(String s) {
        int a = 0, b = s.length();
        while (a < b && space(s.charAt(a))) a++;
        while (b > a && space(s.charAt(b - 1))) b--;
        return s.substring(a, b);
    }

    /** s[:n], counted in characters as Python counts them (an emoji is one). */
    public static String head(String s, int n) {
        int count = s.codePointCount(0, s.length());
        return count <= n ? s : s.substring(0, s.offsetByCodePoints(0, n));
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> asMap(Object v) { return v instanceof Map ? (Map<String, Object>) v : new LinkedHashMap<>(); }

    @SuppressWarnings("unchecked")
    public static List<Object> asList(Object v) { return v instanceof List ? (List<Object>) v : new ArrayList<>(); }

    /** d.get(k, otherwise) for a map that may be null. */
    public static Object get(Object d, String k, Object otherwise) {
        Map<String, Object> m = asMap(d);
        return m.containsKey(k) ? m.get(k) : otherwise;
    }
}
