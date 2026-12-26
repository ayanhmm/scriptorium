package scriptorium.draft.service;

import scriptorium.fields.DetailFields;
import scriptorium.fields.SaveMarks;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** A story file as a draft keeps it: its words only, always written the same way, so two are the same when their texts are. */
final class Plain {
    private static final List<String> LEFT_OUT = List.of(SaveMarks.BY, SaveMarks.AT, SaveMarks.PARENT, SaveMarks.MERGED);

    private Plain() {}

    /** Without who saved it, and without each scene's count and preview (worked out again at every save). null stays null. */
    static String text(String path, Map<String, Object> file) {
        if (file == null) return null;
        Map<String, Object> o = new LinkedHashMap<>(file);
        LEFT_OUT.forEach(o::remove);
        Map<String, Object> scenes = path.startsWith("entries/") ? Json.map(o.get(DetailFields.SCENES)) : null;
        if (scenes != null) {
            Map<String, Object> bare = new LinkedHashMap<>();
            scenes.forEach((column, l) -> bare.put(column, Json.listOrEmpty(l).stream().map(Plain::bare).toList()));
            o.put(DetailFields.SCENES, bare);
        }
        return Js.file(o);
    }

    private static Object bare(Object scene) {
        if (Json.map(scene) == null) return scene;
        Map<String, Object> s = new LinkedHashMap<>(Json.map(scene));
        s.remove("words");
        s.remove("preview");
        return s;
    }

    static Map<String, String> texts(Map<String, Map<String, Object>> pieces) {
        Map<String, String> out = new LinkedHashMap<>();
        pieces.forEach((p, o) -> out.put(p, text(p, o)));
        return out;
    }

    static Map<String, Map<String, Object>> parsed(Map<String, String> texts) {
        Map<String, Map<String, Object>> out = new LinkedHashMap<>();
        texts.forEach((p, t) -> { if (t != null) out.put(p, Json.object(t)); });
        return out;
    }

    /** What was, with these put in (null: that file is gone). */
    static Map<String, String> with(Map<String, String> was, Map<String, String> changes) {
        Map<String, String> out = new LinkedHashMap<>(was);
        changes.forEach((p, t) -> { if (t == null) out.remove(p); else out.put(p, t); });
        return out;
    }

    /** What to put into one to get the other. */
    static Map<String, String> between(Map<String, String> from, Map<String, String> to) {
        Map<String, String> out = new LinkedHashMap<>();
        to.forEach((p, t) -> { if (!Objects.equals(t, from.get(p))) out.put(p, t); });
        from.forEach((p, t) -> { if (t != null && !to.containsKey(p)) out.put(p, null); });
        return out;
    }

    /** The same words, whatever order the fields are written in (after a merge a page may write them in another). */
    static boolean same(String a, String b) {
        if (a == null || b == null || a.equals(b)) return Objects.equals(a, b);
        return a.length() == b.length() && Objects.equals(Json.object(a), Json.object(b));
    }
}
