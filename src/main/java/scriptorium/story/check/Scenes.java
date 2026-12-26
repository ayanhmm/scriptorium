package scriptorium.story.check;

import scriptorium.fields.DetailFields;
import scriptorium.fields.SceneFields;
import scriptorium.fields.StoryFields;
import scriptorium.story.check.StoryCheck.Limits;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** The scenes written on a thing, with their snapshots; and the time in the story each scene happens at. */
final class Scenes {
    private static final Set<String> STATUSES = Set.of("idea", "outlined", "draft", "written", "revised", "final");
    private static final int MOST_SNAPSHOTS = 30;
    private static final double FARTHEST = 1e9;

    private final Known known;
    private final Cuts cuts;
    private final Limits limits;

    Scenes(Known known, Cuts cuts, Limits limits) {
        this.known = known;
        this.cuts = cuts;
        this.limits = limits;
    }

    /** {column: [scene]}. */
    Map<String, Object> all(Object raw, String key) {
        Map<String, Object> out = new LinkedHashMap<>(), from = Json.map(raw);
        for (String column : from == null ? List.<String>of() : Js.names(from)) {
            if (!Known.id(column)) continue;
            List<Object> list = new ArrayList<>();
            Set<Object> seen = new HashSet<>();
            for (Object s : cuts.list(from.get(column), limits.scenes(), () -> "scenes in " + cuts.who(key))) {
                if (Known.id(Read.get(s, "id")) && !seen.contains(Read.get(s, "id")) && Read.get(s, "text") instanceof String text) {
                    seen.add(Read.get(s, "id"));
                    list.add(one(s, text, key));
                }
            }
            if (!list.isEmpty()) out.put(column, list);
        }
        return out;
    }

    private Map<String, Object> one(Object s, String text, String key) {
        String named = "the scene “" + (Js.truthy(Read.get(s, "title")) ? Js.string(Read.get(s, "title")) : "untitled") + "” in ";
        Map<String, Object> as = Read.of("id", Read.get(s, "id"), "title", Js.cut(Read.text(Read.get(s, "title")), 120), "text", cuts.text(text, limits.text(), () -> named + cuts.who(key)));
        Object t = Read.get(s, "t");
        if (Read.get(s, SceneFields.STATUS) instanceof String x && STATUSES.contains(x)) as.put(SceneFields.STATUS, x);
        if (Read.get(s, SceneFields.PLACE) instanceof String p && known.locations.contains(p)) as.put(SceneFields.PLACE, p);
        if (Js.finite(t) && Math.abs(((Number) t).doubleValue()) < FARTHEST) as.put("t", t);
        List<Object> lines = Json.listOrEmpty(Read.get(s, StoryFields.PLOTLINES)).stream().filter(x -> x instanceof String && known.storylines.contains(x)).distinct().toList();
        if (!lines.isEmpty()) as.put(StoryFields.PLOTLINES, lines);
        List<Object> snaps = snapshots(cuts.list(Read.get(s, SceneFields.SNAPS), MOST_SNAPSHOTS, () -> "snapshots of " + named + cuts.who(key)), named, key);
        if (!snaps.isEmpty()) as.put(SceneFields.SNAPS, snaps);
        return as;
    }

    private List<Object> snapshots(List<Object> raw, String scene, String key) {
        List<Object> out = new ArrayList<>();
        Set<Object> seen = new HashSet<>();
        for (Object q : raw) {
            if (!Known.id(Read.get(q, "id")) || seen.contains(Read.get(q, "id")) || !(Read.get(q, "text") instanceof String text)) continue;
            seen.add(Read.get(q, "id"));
            out.add(Read.of("id", Read.get(q, "id"), "name", Js.cut(Read.text(Read.get(q, "name")), 80), "at", Js.cut(Read.text(Read.get(q, "at")), 40), "title", Js.cut(Read.text(Read.get(q, "title")), 120),
                    "text", cuts.text(text, limits.text(), () -> "a snapshot of " + scene + cuts.who(key))));
        }
        return out;
    }

    /** Every scene gets a time: one without sits between its neighbours in reading order, so until the writer says otherwise things happen in the order they are read. */
    static void times(List<Object> chapters, Map<String, Object> details, String column) {
        List<Map<String, Object>> all = new ArrayList<>();
        for (Object c : chapters) for (Object s : Json.listOrEmpty(Read.get(Read.get(details.get("episode:" + Read.get(c, "id")), DetailFields.SCENES), column))) all.add(Json.map(s));
        Double before = null;
        for (int i = 0; i < all.size(); i++) {
            Map<String, Object> s = all.get(i);
            if (s.get("t") instanceof Number t) {
                before = t.doubleValue();
                continue;
            }
            Double after = null;
            for (int j = i + 1; j < all.size() && after == null; j++) if (all.get(j).get("t") instanceof Number t) after = t.doubleValue();
            before = before != null && after != null ? (before + after) / 2 : before != null ? before + 1 : after != null ? after - 1 : 1;
            s.put("t", Js.number(before));
        }
    }
}
