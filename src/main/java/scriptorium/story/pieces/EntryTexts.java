package scriptorium.story.pieces;

import scriptorium.fields.DetailFields;
import scriptorium.fields.SceneFields;
import scriptorium.util.Json;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Puts a thing's texts and snapshots (its bodies/ and snaps/ files) back into its description, as plain text. */
public final class EntryTexts {
    private EntryTexts() {}

    public static void putIn(Map<String, Object> entry, Map<String, Object> body, Map<String, Object> snaps) {
        Map<String, Object> columns = new LinkedHashMap<>(), kept = Json.map(body.get("text"));
        if (kept != null) kept.forEach((column, t) -> columns.put(column, Paragraphs.text(t)));
        entry.put("text", columns);
        Map<String, Object> notes = Json.map(body.get(DetailFields.NOTES));
        for (Object o : Json.listOrEmpty(entry.get(DetailFields.NOTES))) {
            Map<String, Object> n = Json.map(o), b = n == null || notes == null ? null : Json.map(notes.get(String.valueOf(n.get("id"))));
            if (n == null) continue;
            n.put("text", b == null ? "" : Paragraphs.text(b.get("text")));
            if (b != null && b.get("comments") != null) n.put("comments", b.get("comments"));
        }
        Map<String, Object> scenes = Json.map(entry.get(DetailFields.SCENES));
        if (scenes != null) scenes.forEach((column, list) -> scenes(Json.listOrEmpty(list), of(body, column), of(snaps, column)));
    }

    private static void scenes(List<Object> list, Map<String, Object> texts, Map<String, Object> snaps) {
        for (Object o : list) {
            Map<String, Object> s = Json.map(o);
            if (s == null) continue;
            s.remove("words");   // (counted when they are asked for, or written)
            s.remove("preview");
            s.put("text", Paragraphs.text(texts.get(String.valueOf(s.get("id")))));
            Object kept = snaps.get(String.valueOf(s.get("id")));
            if (kept != null) s.put(SceneFields.SNAPS, kept);
        }
    }

    private static Map<String, Object> of(Map<String, Object> file, String column) {
        Map<String, Object> scenes = Json.map(file.get(DetailFields.SCENES)), m = scenes == null ? null : Json.map(scenes.get(column));
        return m == null ? Map.of() : m;
    }
}
