package scriptorium.story.check;

import scriptorium.fields.DetailFields;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** The callbacks between chapters (or scenes of them), the relationships, and where each stands on the Connections view. */
final class Links {
    private static final int MOST_CALLBACKS = 600, MOST_RELATIONSHIPS = 1500, MOST_PLACED = 400;

    private Links() {}

    /** Has the chapter a scene with this id, in any column? */
    static boolean hasScene(Map<String, Object> details, Object chapter, Object scene) {
        Map<String, Object> scenes = Json.map(Read.get(details.get("episode:" + chapter), DetailFields.SCENES));
        return scenes != null && scenes.values().stream().anyMatch(l -> Json.listOrEmpty(l).stream().anyMatch(s -> Read.get(s, "id").equals(scene)));
    }

    static List<Object> callbacks(Object raw, Known known, Map<String, Object> details, Cuts cuts) {
        List<Object> out = new ArrayList<>();
        Set<Object> seen = new HashSet<>();
        for (Object l : cuts.list(raw, MOST_CALLBACKS, () -> "callback links")) {
            if (!Known.id(Read.get(l, "id")) || seen.contains(Read.get(l, "id")) || !Js.truthy(Read.get(l, "a")) || !Js.truthy(Read.get(l, "b"))) continue;
            Map<String, Object> a = end(Read.get(l, "a"), known, details), b = end(Read.get(l, "b"), known, details);
            if (a == null || b == null || (a.get("m").equals("") && b.get("m").equals("")) || a.equals(b)) continue;
            seen.add(Read.get(l, "id"));
            out.add(Read.of("id", Read.get(l, "id"), "a", a, "b", b, "note", cuts.text(Read.text(Read.get(l, "note")), 600, () -> "the note of a callback link")));
        }
        return out;
    }

    /** One end: a chapter ("" when not chosen yet), and maybe a scene of it. null when it points at a chapter that isn't there. */
    private static Map<String, Object> end(Object raw, Known known, Map<String, Object> details) {
        Object m = Read.get(raw, "m"), s = Read.get(raw, "s");
        boolean there = m instanceof String && known.chapters.contains(m);
        if (Js.truthy(m) && !there) return null;
        Map<String, Object> out = Read.of("m", there ? m : "");
        if (there && s instanceof String && hasScene(details, m, s)) out.put("s", s);
        return out;
    }

    static List<Object> relationships(Object raw, Known known, Cuts cuts) {
        List<Object> out = new ArrayList<>();
        Set<Object> seen = new HashSet<>();
        for (Object r : cuts.list(raw, MOST_RELATIONSHIPS, () -> "relationships")) {
            Object id = Read.get(r, "id"), a = Read.get(r, "a"), b = Read.get(r, "b");
            if (!Known.id(id) || seen.contains(id) || !known.someone(a) || !known.someone(b) || a.equals(b)) continue;
            seen.add(id);
            Map<String, Object> as = Read.of("id", id, "a", a, "b", b, "label", Js.cut(Js.trim(Read.text(Read.get(r, "label"))), 60));
            if (Boolean.FALSE.equals(Read.get(r, "dir"))) as.put("dir", false);
            out.add(as);
        }
        return out;
    }

    static Map<String, Object> places(Object raw, Known known) {
        Map<String, Object> out = new LinkedHashMap<>(), from = Json.map(raw);
        for (String k : from == null ? List.<String>of() : Js.names(from).stream().limit(MOST_PLACED).toList()) {
            Object x = Read.get(from.get(k), "x"), y = Read.get(from.get(k), "y");
            if (known.someone(k) && Js.finite(x) && Js.finite(y)) out.put(k, Read.of("x", rounded(x), "y", rounded(y)));
        }
        return out;
    }

    private static Number rounded(Object v) { return Js.number(Math.floor(((Number) v).doubleValue() + 0.5)); }
}
