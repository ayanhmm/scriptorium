package scriptorium.story.service;

import scriptorium.fields.DetailFields;
import scriptorium.fields.StoryFields;
import scriptorium.library.api.StoryFiles;
import scriptorium.story.api.StoryReading;
import scriptorium.story.check.StoryCheck;
import scriptorium.util.Json;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Reads a story afresh for each question: what is answered is what is on disk. */
public final class StoryReadingService implements StoryReading {
    private static final String CHAPTER = "episode:";

    private final BookFiles files;

    public StoryReadingService(StoryFiles files, StoryCheck.Limits limits) { this.files = new BookFiles(files, new StoryCheck(limits)); }

    @Override
    public Map<String, Object> overview(Path story) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>(), meta = Json.map(b.story().get(StoryFields.META));
        out.put("title", meta.get("title"));
        out.put("chapters", b.list(StoryFields.MOMENTS).size());
        out.put(DetailFields.SCENES, sceneCards(b).size());
        out.put("words", b.list(StoryFields.MOMENTS).stream().mapToLong(m -> Scenes.words(b.scenesOf(id(m)))).sum());
        out.put("characters", b.list(StoryFields.ENTITIES).size());
        out.put("belongings", b.list(StoryFields.WEAPONS).size());
        out.put("locations", b.list(StoryFields.PLACES).size());
        out.put("storylines", b.list(StoryFields.PLOTLINES).size());
        out.put("maps", b.list("maps").size());
        if (!b.leftOut().isEmpty()) out.put("leftOut", b.leftOut());   // (past a limit: the page keeps saving off for such a story)
        return out;
    }

    @Override
    public Map<String, Object> chapters(Path story) {
        Book b = files.open(story);
        List<Object> out = new ArrayList<>();
        for (Map<String, Object> m : b.list(StoryFields.MOMENTS)) out.add(chapterLine(b, m, out.size() + 1));
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("chapters", out);
        r.put(StoryFields.ARCS, b.list(StoryFields.ARCS));
        r.put(StoryFields.SUBARCS, b.list(StoryFields.SUBARCS));
        return r;
    }

    @Override
    public Map<String, Object> chapter(Path story, String id) {
        Book b = files.open(story, CHAPTER + id);
        Map<String, Object> m = b.byId(StoryFields.MOMENTS, id);
        if (m == null) return null;
        Map<String, Object> out = chapterLine(b, m, b.list(StoryFields.MOMENTS).indexOf(m) + 1);
        out.put(StoryFields.DETAILS, details(b, CHAPTER + id));
        out.put("positions", b.list(StoryFields.KEYS).stream().filter(k -> id.equals(k.get("m"))).toList());
        out.put("belongingPositions", b.list(StoryFields.WKEYS).stream().filter(k -> id.equals(k.get("m"))).toList());
        return out;
    }

    @Override
    public List<Map<String, Object>> scenes(Path story) { return sceneCards(files.open(story)); }

    @Override
    public Map<String, Object> scene(Path story, String chapter, String id) {
        List<Map<String, Object>> scenes = files.open(story, CHAPTER + chapter).scenesOf(chapter);
        for (int i = 0; i < scenes.size(); i++) if (id.equals(scenes.get(i).get("id"))) return Scenes.whole(scenes.get(i), chapter, i + 1);
        return null;
    }

    @Override
    public Map<String, Object> things(Path story, Kind kind) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", b.list(kind.list));
        out.put(StoryFields.GROUPS, b.list(StoryFields.GROUPS).stream().filter(g -> kind.key.equals(g.get("kind"))).toList());
        return out;
    }

    @Override
    public Map<String, Object> thing(Path story, Kind kind, String id) {
        Book b = files.open(story, kind.key + ":" + id);
        Map<String, Object> m = b.byId(kind.list, id);
        if (m == null) return null;
        Map<String, Object> out = new LinkedHashMap<>(m);
        out.put(StoryFields.DETAILS, details(b, kind.key + ":" + id));
        return out;
    }

    @Override
    public Map<String, Object> positions(Path story) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("characters", b.list(StoryFields.KEYS));
        out.put("belongings", b.list(StoryFields.WKEYS));
        return out;
    }

    @Override
    public Map<String, Object> connections(Path story) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("callbacks", b.list(StoryFields.LINKS));
        out.put("relationships", b.list(StoryFields.RELATIONS));
        out.put(StoryFields.PLACES, b.story().get(StoryFields.RELPOS));
        return out;
    }

    @Override
    public List<Object> storylines(Path story) { return new ArrayList<>(files.open(story).list(StoryFields.PLOTLINES)); }

    @Override
    public Map<String, Object> maps(Path story) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("maps", b.list("maps"));
        out.put("pieces", b.list("mapPieces"));
        return out;
    }

    @Override
    public Map<String, Object> settings(Path story) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put(StoryFields.FILTERS, b.list(StoryFields.FILTERS));
        out.put("columns", b.columns());
        return out;
    }

    private static Map<String, Object> chapterLine(Book b, Map<String, Object> m, int number) {
        List<Map<String, Object>> scenes = b.scenesOf(id(m));
        Map<String, Object> out = new LinkedHashMap<>(m);
        out.put("number", number);
        out.put(DetailFields.SCENES, scenes.size());
        out.put("words", Scenes.words(scenes));
        return out;
    }

    private static List<Map<String, Object>> sceneCards(Book b) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> m : b.list(StoryFields.MOMENTS)) {
            int n = 0;
            for (Map<String, Object> s : b.scenesOf(id(m))) out.add(Scenes.card(s, id(m), ++n));
        }
        return out;
    }

    /** What is written on it; empty when nothing is. The counts and previews kept beside each scene are left out: its whole text is there. */
    private static Map<String, Object> details(Book b, String key) {
        Map<String, Object> e = b.entry(key);
        if (e == null) return Map.of();
        for (Object list : Json.map(e.get(DetailFields.SCENES)).values()) for (Object s : Json.listOrEmpty(list)) Json.map(s).keySet().removeAll(List.of("words", "preview"));
        return e;
    }

    private static String id(Map<String, Object> m) { return String.valueOf(m.get("id")); }
}
