package scriptorium.story.service;

import scriptorium.util.Json;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** How a scene is told: in a list (its words counted and a preview, without the text), or whole. */
final class Scenes {
    private Scenes() {}

    /** In a list, with the chapter it is in. */
    static Map<String, Object> card(Map<String, Object> scene, String chapter, int number) {
        Map<String, Object> out = named(chapter, number);
        out.putAll(scene);
        out.remove("text");
        out.remove("snaps");
        out.put("words", words(scene));
        if (!(scene.get("preview") instanceof String)) out.put("preview", Paragraphs.preview(text(scene)));
        out.put("snapshots", Json.listOrEmpty(scene.get("snaps")).size());
        return out;
    }

    static Map<String, Object> whole(Map<String, Object> scene, String chapter, int number) {
        Map<String, Object> out = named(chapter, number);
        out.putAll(scene);
        String text = text(scene);
        out.put("text", text);
        out.put("words", Paragraphs.words(text));
        out.remove("preview");
        out.put("snaps", Json.listOrEmpty(scene.get("snaps")));
        return out;
    }

    /** As counted when it was saved, or now (a story in one file has no counts). */
    static long words(Map<String, Object> scene) { return scene.get("words") instanceof Number n ? n.longValue() : Paragraphs.words(text(scene)); }

    static long words(List<Map<String, Object>> scenes) { return scenes.stream().mapToLong(Scenes::words).sum(); }

    private static String text(Map<String, Object> scene) { return Paragraphs.text(scene.get("text")); }

    private static Map<String, Object> named(String chapter, int number) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("chapter", chapter);
        out.put("number", number);
        return out;
    }
}
