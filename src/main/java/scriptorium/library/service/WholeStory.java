package scriptorium.library.service;

import scriptorium.fields.DetailFields;
import scriptorium.fields.MetaFields;
import scriptorium.fields.SceneFields;
import scriptorium.fields.StoryFields;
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
        Map<String, Object> meta = Json.map(o.get(StoryFields.META));
        Object layout = meta == null ? null : meta.get(MetaFields.LAYOUT);
        if (Long.valueOf(2).equals(layout)) {
            Map<String, Object> det = new LinkedHashMap<>();
            for (Map<String, Object> j : old.pieces(story, StoryFields.DETAILS)) if (j.containsKey("entry")) det.put((String) j.get("key"), j.get("entry"));
            o.put(StoryFields.DETAILS, det);
            return o;
        }
        if (!Long.valueOf(3).equals(layout)) return o;
        Map<String, Object> det = Json.map(o.get(StoryFields.DETAILS)) == null ? new LinkedHashMap<>() : Json.map(o.get(StoryFields.DETAILS));
        for (Map<String, Object> b : old.pieces(story, "bodies")) putBody(det, b);
        for (Map<String, Object> sn : old.pieces(story, "snaps")) {
            Map<String, Object> e = Json.map(det.get((String) sn.get("key")));
            if (e != null) putScenes(e, Json.map(sn.get(DetailFields.SCENES)), SceneFields.SNAPS);
        }
        for (Object ev : det.values()) {
            Map<String, Object> e = Json.map(ev);
            if (e != null) tidy(e);
        }
        o.put(StoryFields.DETAILS, det);
        return o;
    }

    /** One bodies/ file put back into its entry: its text, its notes' text and its scenes' text. */
    private static void putBody(Map<String, Object> det, Map<String, Object> b) {
        Map<String, Object> e = Json.map(det.computeIfAbsent((String) b.get("key"), k -> new LinkedHashMap<>()));
        if (e == null) return;
        if (Json.truthy(b.get("text"))) e.put("text", b.get("text"));
        Map<String, Object> notes = Json.map(b.get(DetailFields.NOTES));
        for (Object no : Json.listOrEmpty(e.get(DetailFields.NOTES))) {
            Map<String, Object> n = Json.map(no);
            Map<String, Object> nb = n == null || notes == null ? null : Json.map(notes.get(String.valueOf(n.get("id"))));
            if (nb != null) {
                n.put("text", nb.getOrDefault("text", ""));
                if (nb.containsKey("comments")) n.put("comments", nb.get("comments"));
            }
        }
        putScenes(e, Json.map(b.get(DetailFields.SCENES)), "text");
    }

    /** What layout 3 left out of an entry is put in as empty, and what only its index had is taken away. */
    private static void tidy(Map<String, Object> e) {
        e.putIfAbsent("text", new LinkedHashMap<>());
        for (Object no : Json.listOrEmpty(e.get(DetailFields.NOTES))) {
            Map<String, Object> n = Json.map(no);
            if (n != null) n.putIfAbsent("text", "");
        }
        Map<String, Object> scenes = Json.map(e.get(DetailFields.SCENES));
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
        Map<String, Object> scenes = Json.map(entry.get(DetailFields.SCENES));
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
