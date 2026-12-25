package scriptorium.story.service;

import scriptorium.library.api.StoryFiles;
import scriptorium.story.api.StoryReading;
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

    public StoryReadingService(StoryFiles files) { this.files = new BookFiles(files); }

    @Override
    public Map<String, Object> overview(Path story) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>(), meta = Json.map(b.doc().get("meta"));
        out.put("title", meta != null && meta.get("title") instanceof String t ? t : "");
        out.put("chapters", b.list("moments").size());
        out.put("scenes", sceneCards(b).size());
        out.put("words", b.list("moments").stream().mapToLong(m -> Scenes.words(b.scenesOf(id(m)))).sum());
        out.put("characters", b.list("entities").size());
        out.put("belongings", b.list("weapons").size());
        out.put("locations", b.list("places").size());
        out.put("storylines", b.list("plotlines").size());
        out.put("maps", b.list("maps").size());
        return out;
    }

    @Override
    public Map<String, Object> chapters(Path story) {
        Book b = files.open(story);
        List<Object> out = new ArrayList<>();
        for (Map<String, Object> m : b.list("moments")) out.add(chapterLine(b, m, out.size() + 1));
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("chapters", out);
        r.putAll(b.only("arcs", "subarcs"));
        return r;
    }

    @Override
    public Map<String, Object> chapter(Path story, String id) {
        Book b = files.open(story);
        Map<String, Object> m = b.byId("moments", id);
        if (m == null) return null;
        Map<String, Object> out = chapterLine(b, m, b.list("moments").indexOf(m) + 1);
        out.put("details", details(story, b, CHAPTER + id));
        out.put("positions", b.list("keys").stream().filter(k -> id.equals(k.get("m"))).toList());
        out.put("belongingPositions", b.list("wkeys").stream().filter(k -> id.equals(k.get("m"))).toList());
        return out;
    }

    @Override
    public List<Map<String, Object>> scenes(Path story) { return sceneCards(files.open(story)); }

    @Override
    public Map<String, Object> scene(Path story, String chapter, String id) {
        Book b = files.open(story);
        if (b.byId("moments", chapter) == null || b.scenesOf(chapter).stream().noneMatch(s -> id.equals(s.get("id")))) return null;
        files.entry(story, b, CHAPTER + chapter);
        List<Map<String, Object>> scenes = b.scenesOf(chapter);
        for (int i = 0; i < scenes.size(); i++) if (id.equals(scenes.get(i).get("id"))) return Scenes.whole(scenes.get(i), chapter, i + 1);
        return null;
    }

    @Override
    public Map<String, Object> things(Path story, Kind kind) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("items", b.list(kind.list));
        out.put("groups", b.list("groups").stream().filter(g -> kind.key.equals(g.get("kind"))).toList());
        return out;
    }

    @Override
    public Map<String, Object> thing(Path story, Kind kind, String id) {
        Book b = files.open(story);
        Map<String, Object> m = b.byId(kind.list, id);
        if (m == null) return null;
        Map<String, Object> out = new LinkedHashMap<>(m);
        out.put("details", details(story, b, kind.key + ":" + id));
        return out;
    }

    @Override
    public Map<String, Object> positions(Path story) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("characters", b.list("keys"));
        out.put("belongings", b.list("wkeys"));
        return out;
    }

    @Override
    public Map<String, Object> connections(Path story) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>(), at = Json.map(b.doc().get("relpos"));
        out.put("callbacks", b.list("links"));
        out.put("relationships", b.list("relations"));
        out.put("places", at == null ? Map.of() : at);
        return out;
    }

    @Override
    public List<Object> storylines(Path story) { return new ArrayList<>(files.open(story).list("plotlines")); }

    @Override
    public Map<String, Object> maps(Path story) {
        Map<String, Object> b = files.open(story).only("maps", "mapPieces"), out = new LinkedHashMap<>();
        out.put("maps", b.get("maps"));
        out.put("pieces", b.get("mapPieces"));
        return out;
    }

    @Override
    public Map<String, Object> settings(Path story) {
        Book b = files.open(story);
        Map<String, Object> out = new LinkedHashMap<>(), columns = Json.map(b.doc().get("tabs"));
        out.put("filters", b.list("filters"));
        out.put("columns", columns == null ? Map.of() : columns);
        return out;
    }

    private static Map<String, Object> chapterLine(Book b, Map<String, Object> m, int number) {
        List<Map<String, Object>> scenes = b.scenesOf(id(m));
        Map<String, Object> out = new LinkedHashMap<>(m);
        out.put("number", number);
        out.put("scenes", scenes.size());
        out.put("words", Scenes.words(scenes));
        return out;
    }

    private static List<Map<String, Object>> sceneCards(Book b) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> m : b.list("moments")) {
            int n = 0;
            for (Map<String, Object> s : b.scenesOf(id(m))) out.add(Scenes.card(s, id(m), ++n));
        }
        return out;
    }

    /** What is written on it; empty when nothing is. The counts and previews kept beside each scene are left out: its whole text is there. */
    private Map<String, Object> details(Path story, Book b, String key) {
        Map<String, Object> e = files.entry(story, b, key), scenes = e == null ? null : Json.map(e.get("scenes"));
        if (scenes != null) for (Object list : scenes.values()) for (Object s : Json.listOrEmpty(list)) if (Json.map(s) != null) Json.map(s).keySet().removeAll(List.of("words", "preview"));
        return e == null ? Map.of() : e;
    }

    private static String id(Map<String, Object> m) { return String.valueOf(m.get("id")); }
}
