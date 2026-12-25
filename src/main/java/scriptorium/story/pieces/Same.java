package scriptorium.story.pieces;

import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.Iterator;
import java.util.List;
import java.util.Map;

/** Values of a story file compared as the page compares them: as the text they would be written as, so an object's order counts. */
final class Same {
    /** No such field or item (null is a value of its own in JSON). */
    static final Object NONE = new Object() {
        @Override
        public String toString() { return "(none)"; }
    };

    private Same() {}

    static boolean same(Object a, Object b) {
        if (a == b) return true;
        if (a == NONE || b == NONE || a == null || b == null) return false;
        if (a instanceof Number x && b instanceof Number y) return Js.text(x).equals(Js.text(y));
        if (a instanceof List<?> x && b instanceof List<?> y) {
            if (x.size() != y.size()) return false;
            Iterator<?> i = y.iterator();
            for (Object v : x) if (!same(v, i.next())) return false;
            return true;
        }
        if (a instanceof Map<?, ?> && b instanceof Map<?, ?>) {
            Map<String, Object> x = Json.map(a), y = Json.map(b);
            List<String> names = Js.names(x);
            if (!names.equals(Js.names(y))) return false;
            for (String n : names) if (!same(x.get(n), y.get(n))) return false;
            return true;
        }
        return a.equals(b);
    }

    /** The field, or NONE. */
    static Object field(Map<String, Object> o, String name) { return o.containsKey(name) ? o.get(name) : NONE; }
}
