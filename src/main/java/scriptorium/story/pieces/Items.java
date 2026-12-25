package scriptorium.story.pieces;

import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.List;
import java.util.Map;

/** The items of a story's lists, told apart, and found again by a path ("details", "#id:s1", "title"). */
public final class Items {
    private Items() {}

    /** What an item goes by in a merge: its id; for a position its character or belonging, chapter and scene; else what it is. */
    static String id(Object x) {
        Map<String, Object> m = Json.map(x);
        if (m != null && m.get("id") instanceof String id) return "id:" + id;
        if (m != null && (m.containsKey("e") || m.containsKey("w"))) return "k:" + part(m, "e") + "|" + part(m, "w") + "|" + part(m, "m") + "|" + part(m, "s");
        return "v:" + Js.json(x);
    }

    private static String part(Map<String, Object> m, String f) { return Js.truthy(m.get(f)) ? String.valueOf(Js.key(m.get(f))) : ""; }

    static int at(List<Object> list, String id) {
        for (int i = 0; i < list.size(); i++) if (id(list.get(i)).equals(id)) return i;
        return -1;
    }

    /** Puts a value where an issue was, once the writer chose; {@link Issue#GONE} takes it away. A place that is no longer there is left. */
    public static void put(Map<String, Object> file, List<String> path, Object value) {
        Object in = file;
        for (String step : path.subList(0, path.size() - 1)) in = step(in, step);
        String last = path.get(path.size() - 1);
        List<Object> list = Json.list(in);
        if (last.startsWith("#") && list != null) {
            int at = at(list, last.substring(1));
            if (value == Issue.GONE) {
                if (at >= 0) list.remove(at);
            } else if (at >= 0) list.set(at, value);
            else list.add(value);
        } else if (Json.map(in) != null) {
            if (value == Issue.GONE) Json.map(in).remove(last);
            else Json.map(in).put(last, value);
        }
    }

    private static Object step(Object in, String step) {
        if (!step.startsWith("#")) return Json.map(in) == null ? null : Json.map(in).get(step);
        List<Object> list = Json.listOrEmpty(in);
        int at = at(list, step.substring(1));
        return at < 0 ? null : list.get(at);
    }
}
