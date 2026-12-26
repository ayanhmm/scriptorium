package scriptorium.story.pieces;

import scriptorium.fields.DetailFields;
import scriptorium.fields.MetaFields;
import scriptorium.fields.SceneFields;
import scriptorium.fields.StoryFields;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** A checked story as the small files it is kept in, {path: object}: the same as the page's toPieces. Write each with {@link Js#file}. */
public final class Split {
    private static final Pattern PLAIN = Pattern.compile("[A-Za-z0-9_-]{1,20}");
    private static final Set<String> ELSEWHERE = Set.of(StoryFields.DETAILS, StoryFields.KEYS, StoryFields.WKEYS, StoryFields.META, "version");

    private final Map<String, Map<String, Object>> out = new LinkedHashMap<>();
    private final Map<String, Map<String, Object>> before;

    private Split(Map<String, Map<String, Object>> before) { this.before = before; }

    /** before: the story's files as they were (their paragraphs keep their ids); empty for a new story. */
    public static Map<String, Map<String, Object>> of(Map<String, Object> story, Map<String, Map<String, Object>> before) {
        Split s = new Split(before);
        s.lists(story);
        s.positions(story);
        Map<String, Object> details = Json.map(story.get(StoryFields.DETAILS));
        if (details != null) for (String key : Js.names(details)) s.entry(key, Json.map(details.get(key)));
        return s.out;
    }

    private void lists(Map<String, Object> story) {
        Map<String, Object> data = new LinkedHashMap<>(), meta = new LinkedHashMap<>(), from = Json.map(story.get(StoryFields.META));
        meta.put(MetaFields.LAYOUT, 4L);
        for (String f : List.of("id", "title", "source")) if (from != null && from.containsKey(f) && !"".equals(from.get(f))) meta.put(f, from.get(f));
        data.put("version", story.get("version"));
        data.put(StoryFields.META, meta);
        List<String> listed = new ArrayList<>();
        for (Map.Entry<String, List<String>> l : Lists.IN) {
            Map<String, Object> o = new LinkedHashMap<>();
            for (String f : l.getValue()) if (story.containsKey(f)) o.put(f, story.get(f));
            listed.addAll(l.getValue());
            if (!l.getKey().equals(Lists.MAPS) || before.containsKey(Lists.MAPS) || o.values().stream().anyMatch(Json::truthy)) out.put(l.getKey(), o);   // (a story that never had a map gets no maps file)
        }
        story.forEach((f, v) -> { if (!ELSEWHERE.contains(f) && !listed.contains(f)) data.put(f, v); });
        out.put("data.json", data);
    }

    private void positions(Map<String, Object> story) {
        Map<String, Map<String, Object>> charts = new LinkedHashMap<>();
        for (String list : List.of(StoryFields.KEYS, StoryFields.WKEYS)) {
            for (Object k : Json.listOrEmpty(story.get(list))) {
                Object m = Json.map(k).get("m");
                Map<String, Object> chart = charts.computeIfAbsent("chart/" + (m instanceof String s && PLAIN.matcher(s).matches() ? s : "_") + ".json", p -> {
                    Map<String, Object> c = new LinkedHashMap<>();
                    c.put(StoryFields.KEYS, new ArrayList<>());
                    c.put(StoryFields.WKEYS, new ArrayList<>());
                    return c;
                });
                Json.list(chart.get(list)).add(k);
            }
        }
        out.putAll(charts);
    }

    /** One thing: its description, its texts and its scenes' snapshots, a file each. */
    private void entry(String key, Map<String, Object> e) {
        String name = PieceNames.of(key);
        Map<String, Object> entry = first(key), body = first(key), snaps = first(key), old = before.getOrDefault("bodies/" + name, Map.of());
        Map<String, Object> texts = new LinkedHashMap<>(), notes = new LinkedHashMap<>(), scenes = new LinkedHashMap<>(), kept = new LinkedHashMap<>(), from = Json.map(e.get("text"));
        if (from != null) from.forEach((column, t) -> texts.put(column, ParagraphIds.of(Paragraphs.text(t), in(old, "text", column))));
        e.forEach((f, v) -> { if (!f.equals("text") && !f.equals(DetailFields.NOTES) && !f.equals(DetailFields.SCENES)) entry.put(f, v); });
        entry.put(DetailFields.NOTES, notes(e, old, notes));
        entry.put(DetailFields.SCENES, scenes(e, old, scenes, kept));
        body.put("text", texts);
        body.put(DetailFields.NOTES, notes);
        body.put(DetailFields.SCENES, scenes);
        snaps.put(DetailFields.SCENES, kept);
        out.put("entries/" + name, entry);
        if (!texts.isEmpty() || !notes.isEmpty() || !scenes.isEmpty()) out.put("bodies/" + name, body);
        if (!kept.isEmpty()) out.put("snaps/" + name, snaps);
    }

    private static List<Object> notes(Map<String, Object> e, Map<String, Object> old, Map<String, Object> bodies) {
        List<Object> out = new ArrayList<>();
        for (Object o : Json.listOrEmpty(e.get(DetailFields.NOTES))) {
            Map<String, Object> n = new LinkedHashMap<>(Json.map(o)), b = new LinkedHashMap<>();
            String id = Js.key(n.get("id"));
            b.put("text", ParagraphIds.of(Paragraphs.text(n.remove("text")), in(old, DetailFields.NOTES, id, "text")));
            Object comments = n.remove("comments");
            if (Js.truthy(comments)) b.put("comments", comments);
            bodies.put(id, b);
            out.add(n);
        }
        return out;
    }

    private static Map<String, Object> scenes(Map<String, Object> e, Map<String, Object> old, Map<String, Object> bodies, Map<String, Object> snaps) {
        Map<String, Object> out = new LinkedHashMap<>(), from = Json.map(e.get(DetailFields.SCENES));
        if (from != null) from.forEach((column, list) -> {
            List<Object> cards = new ArrayList<>();
            for (Object o : Json.listOrEmpty(list)) {
                Map<String, Object> s = new LinkedHashMap<>(Json.map(o));
                String id = Js.key(s.get("id")), text = Paragraphs.text(s.remove("text"));
                Object kept = s.remove(SceneFields.SNAPS);
                s.remove("words");
                s.remove("preview");
                s.put("words", Paragraphs.words(text));
                s.put("preview", Paragraphs.preview(text));
                under(bodies, column).put(id, ParagraphIds.of(text, in(old, DetailFields.SCENES, column, id)));
                if (!Json.listOrEmpty(kept).isEmpty()) under(snaps, column).put(id, kept);
                cards.add(s);
            }
            out.put(column, cards);
        });
        return out;
    }

    private static Map<String, Object> first(String key) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("key", key);
        return m;
    }

    private static Map<String, Object> under(Map<String, Object> m, String name) { return Json.map(m.computeIfAbsent(name, k -> new LinkedHashMap<>())); }

    private static Object in(Object v, String... path) {
        for (String p : path) v = Json.map(v) == null ? null : Json.map(v).get(p);
        return v;
    }
}
