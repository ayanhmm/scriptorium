package scriptorium.story.pieces;

import scriptorium.fields.DetailFields;
import scriptorium.util.Json;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.BiFunction;

/** The paragraph ids in a whole texts file (bodies/), made ready for a merge. */
final class BodyIds {
    private BodyIds() {}

    /** A copy with every text as paragraphs; null stays null. */
    static Map<String, Object> up(Map<String, Object> body) { return body == null ? null : each(body, Map.of(), (text, none) -> paragraphs(text)); }

    /** The same, each text with the base's ids when its own come from elsewhere (another copy, or another writer's own), so only real changes show. */
    static Map<String, Object> align(Map<String, Object> body, Map<String, Object> base) {
        if (body == null || base == null) return up(body);
        return each(body, base, (text, was) -> {
            List<Object> now = paragraphs(text), old = Json.listOrEmpty(was);
            if (old.isEmpty()) return now;
            Set<Object> ids = new HashSet<>();
            for (Object p : old) ids.add(Json.map(p).get("id"));
            long shared = now.stream().filter(p -> ids.contains(Json.map(p).get("id"))).count();
            return shared * 2 >= Math.min(now.size(), old.size()) ? now : ParagraphIds.of(Paragraphs.text(now), old);
        });
    }

    private static List<Object> paragraphs(Object kept) { return kept instanceof List ? Json.list(kept) : ParagraphIds.of(kept instanceof String s ? s : "", null); }

    /** A copy of the file with every text of it (its columns, notes and scenes) as make says, given the text and the base's text in the same place. */
    private static Map<String, Object> each(Map<String, Object> body, Map<String, Object> base, BiFunction<Object, Object, List<Object>> make) {
        Map<String, Object> out = new LinkedHashMap<>(body), texts = new LinkedHashMap<>(), notes = new LinkedHashMap<>(), scenes = new LinkedHashMap<>();
        in(body, "text").forEach((column, t) -> texts.put(column, make.apply(t, in(base, "text").get(column))));
        in(body, DetailFields.NOTES).forEach((id, n) -> {
            Map<String, Object> note = new LinkedHashMap<>(Json.map(n) == null ? Map.of() : Json.map(n));
            note.put("text", make.apply(note.get("text"), in(in(base, DetailFields.NOTES), id).get("text")));
            notes.put(id, note);
        });
        in(body, DetailFields.SCENES).forEach((column, list) -> {
            Map<String, Object> to = new LinkedHashMap<>();
            in(in(body, DetailFields.SCENES), column).forEach((id, t) -> to.put(id, make.apply(t, in(in(base, DetailFields.SCENES), column).get(id))));
            scenes.put(column, to);
        });
        out.put("text", texts);
        out.put(DetailFields.NOTES, notes);
        out.put(DetailFields.SCENES, scenes);
        return out;
    }

    private static Map<String, Object> in(Map<String, Object> m, String field) { return Json.map(m.get(field)) == null ? Map.of() : Json.map(m.get(field)); }
}
