package scriptorium.library.service;

import scriptorium.store.dao.OldLayoutDao;
import scriptorium.store.dao.StoryDao;
import scriptorium.util.Json;

import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The whole story of an older layout. A story in the old single data.json comes as it is; layout 3 (data.json an index,
 * the text in bodies/, snapshots in snaps/) and layout 2 (one file per entry in details/) have their pieces put back in.
 */
public final class WholeStory {
    private final StoryDao stories;
    private final OldLayoutDao old;

    public WholeStory(StoryDao stories, OldLayoutDao old) {
        this.stories = stories;
        this.old = old;
    }

    Map<String, Object> read(Path story) {
        Map<String, Object> o = stories.read(story);
        if (o == null) return null;
        Map<String, Object> meta = Json.map(o.get("meta"));
        Object layout = meta == null ? null : meta.get("layout");
        if (Long.valueOf(2).equals(layout)) {
            Map<String, Object> det = new LinkedHashMap<>();
            for (Map<String, Object> j : old.pieces(story, "details")) if (j.containsKey("entry")) det.put((String) j.get("key"), j.get("entry"));
            o.put("details", det);
            return o;
        }
        if (!Long.valueOf(3).equals(layout)) return o;
        Map<String, Object> det = Json.map(o.get("details")) == null ? new LinkedHashMap<>() : Json.map(o.get("details"));
        for (Map<String, Object> b : old.pieces(story, "bodies")) putBody(det, b);
        for (Map<String, Object> sn : old.pieces(story, "snaps")) {
            Map<String, Object> e = Json.map(det.get((String) sn.get("key")));
            if (e != null) putScenes(e, Json.map(sn.get("scenes")), "snaps");
        }
        for (Object ev : det.values()) {
            Map<String, Object> e = Json.map(ev);
            if (e != null) tidy(e);
        }
        o.put("details", det);
        return o;
    }

    /** One bodies/ file put back into its entry: its text, its notes' text and its scenes' text. */
    private static void putBody(Map<String, Object> det, Map<String, Object> b) {
        Map<String, Object> e = Json.map(det.computeIfAbsent((String) b.get("key"), k -> new LinkedHashMap<>()));
        if (e == null) return;
        if (Json.truthy(b.get("text"))) e.put("text", b.get("text"));
        Map<String, Object> notes = Json.map(b.get("notes"));
        for (Object no : Json.listOrEmpty(e.get("notes"))) {
            Map<String, Object> n = Json.map(no);
            Map<String, Object> nb = n == null || notes == null ? null : Json.map(notes.get(String.valueOf(n.get("id"))));
            if (nb != null) {
                n.put("text", nb.getOrDefault("text", ""));
                if (nb.containsKey("comments")) n.put("comments", nb.get("comments"));
            }
        }
        putScenes(e, Json.map(b.get("scenes")), "text");
    }

    /** What layout 3 left out of an entry is put in as empty, and what only its index had is taken away. */
    private static void tidy(Map<String, Object> e) {
        e.putIfAbsent("text", new LinkedHashMap<>());
        for (Object no : Json.listOrEmpty(e.get("notes"))) {
            Map<String, Object> n = Json.map(no);
            if (n != null) n.putIfAbsent("text", "");
        }
        Map<String, Object> scenes = Json.map(e.get("scenes"));
        for (Object lst : scenes == null ? List.of() : scenes.values()) {
            for (Object so : Json.listOrEmpty(lst)) {
                Map<String, Object> sc = Json.map(so);
                if (sc == null) continue;
                sc.remove("words");
                sc.remove("preview");
                sc.putIfAbsent("text", "");
            }
        }
    }

    private static void putScenes(Map<String, Object> entry, Map<String, Object> byTrack, String field) {
        if (byTrack == null) return;
        Map<String, Object> scenes = Json.map(entry.get("scenes"));
        for (Map.Entry<String, Object> t : byTrack.entrySet()) {
            Map<String, Object> m = Json.map(t.getValue());
            List<Object> lst = scenes == null ? null : Json.list(scenes.get(t.getKey()));
            if (m == null || lst == null) continue;
            for (Object so : lst) {
                Map<String, Object> sc = Json.map(so);
                if (sc != null && sc.get("id") != null && m.containsKey(String.valueOf(sc.get("id")))) sc.put(field, m.get(String.valueOf(sc.get("id"))));
            }
        }
    }
}
