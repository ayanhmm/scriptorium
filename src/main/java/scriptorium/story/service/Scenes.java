package scriptorium.story.service;

import scriptorium.fields.SceneFields;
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
        out.remove(SceneFields.SNAPS);
        out.put("snapshots", Json.listOrEmpty(scene.get(SceneFields.SNAPS)).size());
        return out;
    }

    static Map<String, Object> whole(Map<String, Object> scene, String chapter, int number) {
        Map<String, Object> out = named(chapter, number);
        out.putAll(scene);
        out.remove("preview");
        out.put(SceneFields.SNAPS, Json.listOrEmpty(scene.get(SceneFields.SNAPS)));
        return out;
    }

    static long words(List<Map<String, Object>> scenes) { return scenes.stream().mapToLong(s -> ((Number) s.get("words")).longValue()).sum(); }

    private static Map<String, Object> named(String chapter, int number) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("chapter", chapter);
        out.put("number", number);
        return out;
    }
}
