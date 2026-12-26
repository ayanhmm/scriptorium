package scriptorium.story.service;

import scriptorium.fields.DetailFields;
import scriptorium.story.pieces.Paragraphs;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.BiConsumer;

/** The word count and first lines kept beside each scene: set aside while the story is put together and checked (they are no part of it), then put back. */
final class Counts {
    private record Kept(Object words, Object preview) {}

    private final Map<List<String>, Kept> kept = new HashMap<>();

    /** Keeps what this thing's file says of its scenes. False when a scene has no count (a file made by hand, or by an agent). */
    boolean keep(String key, Map<String, Object> entry) {
        boolean[] all = {true};
        scenes(entry, (column, s) -> {
            if (s.get("words") instanceof Number) kept.put(List.of(key, column, String.valueOf(s.get("id"))), new Kept(s.get("words"), s.get("preview") instanceof String p ? p : ""));
            else all[0] = false;
        });
        return all[0];
    }

    /** Puts them back; the scenes of a thing whose texts were read (or of a story in one file) are counted from the text. */
    void putBack(Map<String, Object> details, Set<String> read, boolean whole) {
        details.forEach((key, e) -> scenes(Json.map(e), (column, s) -> {
            Kept k = whole || read.contains(key) ? null : kept.get(List.of(key, column, String.valueOf(s.get("id"))));
            String text = Json.str(s.get("text"));
            s.put("words", k == null ? (Object) Paragraphs.words(text) : k.words);
            s.put("preview", k == null ? Paragraphs.preview(text) : Js.cut((String) k.preview, 300));
        }));
    }

    private static void scenes(Map<String, Object> entry, BiConsumer<String, Map<String, Object>> each) {
        Map<String, Object> scenes = Json.map(entry.get(DetailFields.SCENES));
        if (scenes != null) scenes.forEach((column, l) -> { for (Object s : Json.listOrEmpty(l)) if (Json.map(s) != null) each.accept(column, Json.map(s)); });
    }
}
