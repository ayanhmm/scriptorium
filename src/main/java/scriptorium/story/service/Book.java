package scriptorium.story.service;

import scriptorium.fields.DetailFields;
import scriptorium.fields.StoryFields;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** A story put together and checked (every list is there, every id points at something), and what was past a limit and so left out, in words. */
record Book(Map<String, Object> story, List<String> leftOut) {
    /** The first column of a chapter that holds scenes; null when the story has none. */
    private String scenesColumn() {
        for (Object c : Json.listOrEmpty(columns().get("episode"))) if ("plot".equals(Json.map(c).get("type"))) return Json.str(Json.map(c).get("id"));
        return null;
    }

    Map<String, Object> columns() { return Json.map(story.get(StoryFields.TABS)); }

    List<Map<String, Object>> list(String name) { return maps(story.get(name)); }

    /** One of the list's things, by its id; null when there is none. */
    Map<String, Object> byId(String name, String id) {
        for (Map<String, Object> m : list(name)) if (id.equals(m.get("id"))) return m;
        return null;
    }

    /** What is written on one thing ("char:Mira"); null when nothing is. */
    Map<String, Object> entry(String key) { return Json.map(Json.map(story.get(StoryFields.DETAILS)).get(key)); }

    /** A chapter's scenes, in order. */
    List<Map<String, Object>> scenesOf(String chapter) {
        Map<String, Object> entry = entry("episode:" + chapter);
        String column = scenesColumn();
        return entry == null || column == null ? List.of() : maps(Json.map(entry.get(DetailFields.SCENES)).get(column));
    }

    private static List<Map<String, Object>> maps(Object list) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object o : Json.listOrEmpty(list)) out.add(Json.map(o));
        return out;
    }
}
