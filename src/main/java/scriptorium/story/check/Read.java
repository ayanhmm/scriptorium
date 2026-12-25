package scriptorium.story.check;

import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** Small readings the checks share. */
final class Read {
    /** Names JavaScript uses itself: the page keeps a name as a key, so these can't be one. */
    private static final Set<String> RESERVED = Set.of("__proto__", "constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString", "valueOf",
            "__defineGetter__", "__defineSetter__", "__lookupGetter__", "__lookupSetter__");

    private Read() {}

    /** A text no longer than n, or the story is refused. */
    static String must(Object v, String what, int n) {
        if (!(v instanceof String s)) throw new BadStory(what + " must be text");
        if (s.length() > n) throw new BadStory(what + " is too long");
        return s;
    }

    /** The same, where nothing at all is an empty text. */
    static String mustOrNone(Object v, String what, int n) { return v == null ? "" : must(v, what, n); }

    static Object get(Object thing, String field) {
        Map<String, Object> m = Json.map(thing);
        return m == null ? null : m.get(field);
    }

    /** The text, or "" when it isn't one. */
    static String text(Object v) { return v instanceof String s ? s : ""; }

    /** The text without spaces round it, cut to n; the other when that leaves nothing. */
    static String label(Object v, String other, int n) {
        String s = Js.cut(Js.trim(v instanceof String t ? t : other), n);
        return s.isEmpty() ? other : s;
    }

    static String lower(Object v) { return ((String) v).toLowerCase(Locale.ROOT); }

    static void notReserved(String name, String what) {
        if (RESERVED.contains(name)) throw new BadStory(what + " “" + name + "” is a word Scriptorium uses itself, so it cannot be a name. Change it a little, for example “" + name.substring(0, 1).toUpperCase(Locale.ROOT) + name.substring(1) + "”.");
    }

    /** {name: value, …} in this order. */
    static Map<String, Object> of(Object... pairs) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (int i = 0; i < pairs.length; i += 2) m.put((String) pairs[i], pairs[i + 1]);
        return m;
    }
}
