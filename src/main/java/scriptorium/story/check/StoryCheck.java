package scriptorium.story.check;

import scriptorium.fields.CharacterFields;
import scriptorium.fields.SceneFields;
import scriptorium.fields.StoryFields;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Checks a whole story, and brings one from an earlier version up to date: the same as the page's validateData. The answer
 * is a new story with only what is understood; one that can't be a story is refused ({@link BadStory}).
 */
public final class StoryCheck {
    private static final long COLUMNS_NOW = 12;

    /** How much a story may hold (storage-rules.json): scenes in a chapter, characters in a text, side notes on one thing, characters in a side note. */
    public record Limits(int scenes, int text, int notes, int note) {}

    private final Limits limits;

    public StoryCheck(Limits limits) { this.limits = limits; }

    /** story: checked. cuts: every limit it goes past, in words (empty: nothing was left out). */
    public record Checked(Map<String, Object> story, List<String> cuts) {}

    public Checked check(Map<String, Object> d) {
        if (d == null) throw new BadStory("this is not a story file");
        if (!is(d.get("version"), 3) && !is(d.get("version"), 4)) throw new BadStory("this story file is from an older version");
        for (String k : List.of(StoryFields.ENTITIES, StoryFields.PLACES, StoryFields.MOMENTS, StoryFields.WEAPONS, StoryFields.KEYS, StoryFields.WKEYS)) if (Json.list(d.get(k)) == null) throw new BadStory("the file has no \"" + k + "\" list");
        Known known = new Known();
        Cuts cuts = new Cuts(d);
        List<Object> groups = Things.groups(d.get(StoryFields.GROUPS), known), chapters = Chapters.chapters(d.get(StoryFields.MOMENTS), known);
        Map<String, Object> spans = Chapters.spans(chapters, d.get(StoryFields.ARCS), d.get(StoryFields.SUBARCS));
        List<Object> storylines = Chapters.storylines(d.get(StoryFields.PLOTLINES), known, cuts);
        List<Object> characters = Things.characters(d.get(StoryFields.ENTITIES), known), locations = Things.locations(d.get(StoryFields.PLACES), known), belongings = Things.belongings(d.get(StoryFields.WEAPONS), known);
        Things.carried(d.get(StoryFields.ENTITIES), characters, known, cuts);
        List<Object> keys = Positions.characters(d.get(StoryFields.KEYS), known), wkeys = Positions.belongings(d.get(StoryFields.WKEYS), known), filters = Positions.filters(d.get(StoryFields.FILTERS), known);
        Columns columns = new Columns(d.get(StoryFields.TABS), d.get("tabsRev"));
        Map<String, Object> details = new Details(known, cuts, limits, columns).all(d.get(StoryFields.DETAILS));
        if (columns.scenes() != null) Scenes.times(chapters, details, columns.scenes());
        keys.removeIf(k -> gone(k, details));
        wkeys.removeIf(k -> gone(k, details));
        List<Object> callbacks = Links.callbacks(d.get(StoryFields.LINKS), known, details, cuts), relationships = Links.relationships(d.get(StoryFields.RELATIONS), known, cuts);
        Map<String, Object> placed = Links.places(d.get(StoryFields.RELPOS), known);
        Maps maps = new Maps(cuts);
        List<Object> drawn = maps.maps(d.get("maps"), known.locations), pieces = maps.pieces(d.get("mapPieces"));
        if (characters.size() > 400 || locations.size() > 300 || chapters.size() > 400 || belongings.size() > 200 || keys.size() > 20000 || wkeys.size() > 5000 || groups.size() > 80 || filters.size() > 100) throw new BadStory("the timeline is larger than expected");
        Object nextId = nextId(Read.get(d.get(StoryFields.META), "nextId"), locations.size() + chapters.size() + 1);
        if (!atLeast(d.get("placesRev"), 1)) nextId = everyStorysPlaces(locations, known, ((Number) nextId).longValue());
        Object m = d.get(StoryFields.META);
        Map<String, Object> meta = Read.of("nextId", nextId, "saved", meta(m, "saved", 40), "source", meta(m, "source", 120), "id", meta(m, "id", 40), "rev", meta(m, "rev", 40),
                "title", Js.cut(Js.trim(meta(m, "title", Integer.MAX_VALUE)), 120));
        return new Checked(Read.of("version", 4L, StoryFields.META, meta, StoryFields.GROUPS, groups, StoryFields.PLACES, locations, StoryFields.ENTITIES, characters, StoryFields.WEAPONS, belongings, StoryFields.MOMENTS, chapters,
                StoryFields.ARCS, spans.get(StoryFields.ARCS), StoryFields.SUBARCS, spans.get(StoryFields.SUBARCS), StoryFields.KEYS, keys, StoryFields.WKEYS, wkeys, StoryFields.FILTERS, filters, StoryFields.TABS, Read.of("episode", columns.of.get("episode"), "char", columns.of.get("char"), "weapon", columns.of.get("weapon"), SceneFields.PLACE, columns.of.get(SceneFields.PLACE)),
                "tabsRev", COLUMNS_NOW, "placesRev", 1L, StoryFields.PLOTLINES, storylines, StoryFields.LINKS, callbacks, StoryFields.RELATIONS, relationships, StoryFields.RELPOS, placed, "maps", drawn, "mapPieces", pieces, StoryFields.DETAILS, details), cuts.said());
    }

    /** A position of one scene goes when its scene goes. */
    private static boolean gone(Object k, Map<String, Object> details) { return Read.get(k, "s") != null && !Links.hasScene(details, Read.get(k, "m"), Read.get(k, "s")); }

    private static boolean is(Object v, int n) { return v instanceof Number x && x.doubleValue() == n; }

    private static boolean atLeast(Object v, int n) { return v instanceof Number x && x.doubleValue() >= n; }

    private static Object nextId(Object raw, long usual) {
        Object n = raw == null ? (Object) usual : raw;
        if (!Js.whole(n) || ((Number) n).doubleValue() < 1) throw new BadStory("bad id counter");
        return n;
    }

    /** Two places every story has: before someone is born and after they die (added once; the writer may delete them). Answers the next free id. */
    private static long everyStorysPlaces(List<Object> locations, Known known, long next) {
        for (String name : List.of("Not born", "Dead")) {
            if (new ArrayList<>(locations).stream().anyMatch(p -> Read.lower(Read.get(p, "name")).equals(Read.lower(name)))) continue;
            while (known.locations.contains("p" + next)) next++;
            known.locations.add("p" + next);
            locations.add(Read.of("id", "p" + next, "name", name, CharacterFields.GROUP, ""));
            next++;
        }
        return next;
    }

    private static String meta(Object meta, String field, int n) {
        Object v = Read.get(meta, field);
        String s = Js.truthy(v) ? Js.string(v) : "";
        return Js.cut(s, n);
    }
}
