package scriptorium.story.service;

import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A story put together from its files, without the texts when it is kept in pieces: doc has the lists as a whole story
 * file has them, entries what is written on each thing ("char:Mira" and so on).
 */
record Book(Map<String, Object> doc, Map<String, Map<String, Object>> entries, boolean split) {
    /** The first column of a chapter that holds scenes; null when the story has none. */
    String scenesColumn() {
        Map<String, Object> tabs = Json.map(doc.get("tabs"));
        List<Object> columns = tabs == null ? List.of() : Json.listOrEmpty(tabs.get("episode"));
        if (columns.isEmpty()) return "plot";   // (a story with no columns of its own has the usual ones)
        for (Object c : columns) {
            Map<String, Object> m = Json.map(c);
            if (m != null && "plot".equals(m.get("type"))) return Json.str(m.get("id"));
        }
        return null;
    }

    List<Map<String, Object>> list(String name) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object o : Json.listOrEmpty(doc.get(name))) if (Json.map(o) != null) out.add(Json.map(o));
        return out;
    }

    /** One of the list's things, by its id; null when there is none. */
    Map<String, Object> byId(String name, String id) {
        for (Map<String, Object> m : list(name)) if (id.equals(m.get("id"))) return m;
        return null;
    }

    /** A chapter's scenes, in order. */
    List<Map<String, Object>> scenesOf(String chapter) {
        List<Map<String, Object>> out = new ArrayList<>();
        Map<String, Object> entry = entries.get("episode:" + chapter), byColumn = entry == null ? null : Json.map(entry.get("scenes"));
        String column = scenesColumn();
        for (Object s : byColumn == null || column == null ? List.of() : Json.listOrEmpty(byColumn.get(column))) if (Json.map(s) != null) out.add(Json.map(s));
        return out;
    }

    /** These fields of the story, an empty list for one it hasn't. */
    Map<String, Object> only(String... names) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (String n : names) out.put(n, Json.listOrEmpty(doc.get(n)));
        return out;
    }
}
