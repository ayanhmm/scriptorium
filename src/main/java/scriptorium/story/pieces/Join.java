package scriptorium.story.pieces;

import scriptorium.fields.MetaFields;
import scriptorium.fields.StoryFields;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** A story's small files ({path: object}) put together into the whole story: the same as the page's fromPieces. */
public final class Join {
    private static final Pattern KEY = Pattern.compile("(?:episode|char|weapon|place):.[\\s\\S]*");
    private static final List<String> ALWAYS = List.of(StoryFields.MOMENTS, StoryFields.GROUPS, StoryFields.ENTITIES, StoryFields.PLACES, StoryFields.WEAPONS, StoryFields.PLOTLINES);

    private Join() {}

    /** Is this what an entry is called (char:Mira)? */
    public static boolean isKey(Object v) { return v instanceof String s && KEY.matcher(s).matches(); }

    public static Map<String, Object> whole(Map<String, Map<String, Object>> pieces) {
        Map<String, Object> data = pieces.getOrDefault("data.json", Map.of()), story = Lists.withoutAbout(data), meta = new LinkedHashMap<>();
        if (Json.map(data.get(StoryFields.META)) != null) meta.putAll(Json.map(data.get(StoryFields.META)));
        meta.remove(MetaFields.LAYOUT);
        story.put(StoryFields.META, meta);
        for (Map.Entry<String, List<String>> l : Lists.IN) {
            Map<String, Object> o = pieces.getOrDefault(l.getKey(), Map.of());
            for (String f : l.getValue()) if (o.containsKey(f)) story.put(f, o.get(f));
        }
        for (String f : ALWAYS) if (Json.list(story.get(f)) == null) story.put(f, new ArrayList<>());
        positions(pieces, story);
        story.put(StoryFields.DETAILS, details(pieces));
        return story;
    }

    /** The positions of every chapter's file, in reading order (a file of a chapter that is gone comes last). */
    private static void positions(Map<String, Map<String, Object>> pieces, Map<String, Object> story) {
        Map<String, Integer> order = new HashMap<>();
        int i = 0;
        for (Object m : Json.listOrEmpty(story.get(StoryFields.MOMENTS))) order.put("chart/" + (Json.map(m) == null ? null : Js.key(Json.map(m).get("id"))) + ".json", i++);
        List<Object> keys = new ArrayList<>(), wkeys = new ArrayList<>();
        pieces.keySet().stream().filter(p -> p.startsWith("chart/")).sorted(Comparator.comparing((String p) -> order.getOrDefault(p, Integer.MAX_VALUE)).thenComparing(Comparator.naturalOrder())).forEach(p -> {
            keys.addAll(Json.listOrEmpty(pieces.get(p).get(StoryFields.KEYS)));
            wkeys.addAll(Json.listOrEmpty(pieces.get(p).get(StoryFields.WKEYS)));
        });
        story.put(StoryFields.KEYS, keys);
        story.put(StoryFields.WKEYS, wkeys);
    }

    private static Map<String, Object> details(Map<String, Map<String, Object>> pieces) {
        Map<String, Object> out = new LinkedHashMap<>();
        pieces.forEach((path, o) -> {
            if (!path.startsWith("entries/") || !isKey(o.get("key"))) return;
            Map<String, Object> e = Lists.withoutAbout(o);
            e.remove("key");
            out.put((String) o.get("key"), e);
        });
        Map<String, Map<String, Object>> bodies = new HashMap<>(), snaps = new HashMap<>();
        pieces.forEach((path, o) -> {
            if (!isKey(o.get("key")) || !(path.startsWith("bodies/") || path.startsWith("snaps/"))) return;
            out.computeIfAbsent((String) o.get("key"), k -> new LinkedHashMap<>());
            (path.startsWith("bodies/") ? bodies : snaps).put((String) o.get("key"), o);
        });
        out.forEach((key, e) -> EntryTexts.putIn(Json.map(e), bodies.getOrDefault(key, Map.of()), snaps.getOrDefault(key, Map.of())));
        return out;
    }
}
