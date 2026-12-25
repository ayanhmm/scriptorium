package scriptorium.story.service;

import scriptorium.library.api.StoryFiles;
import scriptorium.story.api.StoryReading.Unreadable;
import scriptorium.util.Json;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** Puts a story's files together (the same as the page's fromPieces), and reads one thing's texts when they are asked for. */
final class BookFiles {
    /** What each file says about itself: not part of the story. */
    private static final Set<String> ABOUT_THE_FILE = Set.of("_by", "_at", "_parent", "_merged");
    private static final Pattern KEY = Pattern.compile("^(episode|char|weapon|place):.[\\s\\S]*");
    private static final Map<String, List<String>> LISTS = new LinkedHashMap<>();

    static {
        LISTS.put("index/chapters.json", List.of("moments", "arcs", "subarcs"));
        LISTS.put("index/cast.json", List.of("groups", "entities"));
        LISTS.put("index/places.json", List.of("places"));
        LISTS.put("index/belongings.json", List.of("weapons"));
        LISTS.put("index/storylines.json", List.of("plotlines"));
        LISTS.put("index/links.json", List.of("links", "relations", "relpos"));
        LISTS.put("index/maps.json", List.of("maps", "mapPieces"));
    }

    private final StoryFiles files;

    BookFiles(StoryFiles files) { this.files = files; }

    Book open(Path story) {
        if (Long.valueOf(4).equals(files.layoutOf(story))) return counted(story, split(files.descriptions(story)));
        Map<String, Object> doc = files.readWhole(story);
        if (doc == null) throw new Unreadable("This story could not be opened: its data.json is not a story file.");
        Object v = doc.get("version");
        if (!Long.valueOf(3).equals(v) && !Long.valueOf(4).equals(v)) throw new Unreadable("This story could not be opened: this story file is from an older version.");
        Map<String, Map<String, Object>> entries = new LinkedHashMap<>();
        Map<String, Object> details = Json.map(doc.get("details"));
        if (details != null) details.forEach((k, e) -> { if (KEY.matcher(k).matches() && Json.map(e) != null) entries.put(k, Json.map(e)); });
        return new Book(doc, entries, false);
    }

    /** A chapter saved without its scenes' word counts (made by hand, or by an agent) is read, so they can be counted. */
    private Book counted(Path story, Book book) {
        book.entries().forEach((key, e) -> {
            Map<String, Object> scenes = Json.map(e.get("scenes"));
            if (scenes == null || scenes.values().stream().flatMap(l -> Json.listOrEmpty(l).stream()).allMatch(s -> Json.map(s) == null || Json.map(s).get("words") instanceof Number)) return;
            try {
                entry(story, book, key);
            } catch (Unreadable damaged) {
                // (told as it is, uncounted: asking for the chapter itself says what is wrong)
            }
        });
        return book;
    }

    /** What is written on one thing, whole; null when nothing is. */
    Map<String, Object> entry(Path story, Book book, String key) {
        Map<String, Object> e = book.entries().get(key);
        if (e == null || !book.split()) return e;
        Map<String, Object> body = piece(story, "bodies", key), snaps = piece(story, "snaps", key);
        EntryTexts.putIn(e, body == null ? Map.of() : body, snaps == null ? Map.of() : snaps);
        return e;
    }

    /** One thing's file in this folder; null when it has none. One that is there but damaged is never taken for empty. */
    private Map<String, Object> piece(Path story, String folder, String key) {
        String rel = folder + "/" + PieceNames.of(key), text = files.piece(story, rel);
        if (text == null) return null;
        Map<String, Object> o = Json.object(text);
        if (o == null) throw new Unreadable(rel + " is damaged (it is not a story file Scriptorium can read).");
        return o;
    }

    private static Book split(Map<String, String> texts) {
        Map<String, Map<String, Object>> pieces = new LinkedHashMap<>();
        texts.forEach((path, t) -> { Map<String, Object> o = Json.object(t); if (o != null) pieces.put(path, o); });   // (a damaged file is left out, as on the page)
        Map<String, Object> doc = new LinkedHashMap<>(own(pieces.getOrDefault("data.json", Map.of())));
        LISTS.forEach((path, fields) -> { for (String f : fields) if (pieces.containsKey(path) && pieces.get(path).get(f) != null) doc.put(f, pieces.get(path).get(f)); });
        positions(pieces, doc);
        Map<String, Map<String, Object>> entries = new LinkedHashMap<>();
        pieces.forEach((path, o) -> {
            if (!path.startsWith("entries/") || !(o.get("key") instanceof String key) || !KEY.matcher(key).matches()) return;
            Map<String, Object> e = own(o);
            e.remove("key");
            entries.put(key, e);
        });
        return new Book(doc, entries, true);
    }

    /** The positions of every chapter's file, in reading order (a file of a chapter that is gone comes last). */
    private static void positions(Map<String, Map<String, Object>> pieces, Map<String, Object> doc) {
        Map<String, Integer> order = new HashMap<>();
        for (Object m : Json.listOrEmpty(doc.get("moments"))) if (Json.map(m) != null) order.putIfAbsent("chart/" + Json.map(m).get("id") + ".json", order.size());
        List<Object> keys = new ArrayList<>(), wkeys = new ArrayList<>();
        pieces.keySet().stream().filter(p -> p.startsWith("chart/"))
                .sorted(Comparator.comparing((String p) -> order.getOrDefault(p, Integer.MAX_VALUE)).thenComparing(Comparator.naturalOrder()))
                .forEach(p -> {
                    keys.addAll(Json.listOrEmpty(pieces.get(p).get("keys")));
                    wkeys.addAll(Json.listOrEmpty(pieces.get(p).get("wkeys")));
                });
        doc.put("keys", keys);
        doc.put("wkeys", wkeys);
    }

    private static Map<String, Object> own(Map<String, Object> o) {
        Map<String, Object> out = new LinkedHashMap<>(o);
        out.keySet().removeAll(ABOUT_THE_FILE);
        return out;
    }
}
