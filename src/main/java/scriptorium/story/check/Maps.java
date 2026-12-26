package scriptorium.story.check;

import scriptorium.fields.SceneFields;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** The maps, and the writer's own pieces for them. They are kept whether or not the Maps add-on is in, so taking it out loses nothing. */
final class Maps {
    static final List<String> LAYERS = List.of("water", "land", "terrain", "routes", "borders", "symbols", "labels", "pins");
    private static final Pattern PICTURE = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._-]{0,79}");
    private static final int MOST = 50, MOST_SHAPES = 4000, MOST_PINS = 300, MOST_PIECES = 200, MOST_PIECE_SHAPES = 400, NAME = 80;

    private final Cuts cuts;
    private final MapShapes shapes;

    Maps(Cuts cuts) {
        this.cuts = cuts;
        this.shapes = new MapShapes(cuts);
    }

    List<Object> maps(Object raw, Set<String> locations) {
        List<Object> out = new ArrayList<>();
        Set<Object> ids = new HashSet<>();
        for (Object m : cuts.list(raw, MOST, () -> "maps")) if (Known.id(Read.get(m, "id")) && ids.add(Read.get(m, "id"))) out.add(one(m, locations));
        for (Object m : out) for (Object p : Json.listOrEmpty(Read.get(m, "pins"))) if (!ids.contains(Read.get(p, "to"))) Json.map(p).remove("to");   // (a map a pin opens is known only once every map is)
        return out;
    }

    private Map<String, Object> one(Object m, Set<String> locations) {
        Number w = MapShapes.number(Read.get(m, "w"), 100, 10000, 1600), h = MapShapes.number(Read.get(m, "h"), 100, 10000, 1000);
        double longest = Math.max(w.doubleValue(), h.doubleValue());
        String name = cuts.text(Js.trim(Read.text(Read.get(m, "name"))), NAME, () -> "a map name"), called = name.isEmpty() ? "Map" : name, where = "on the map “" + called + "”";
        List<Object> list = new ArrayList<>(), pins = new ArrayList<>(), order = Json.listOrEmpty(Read.get(m, "order")).stream().filter(k -> k instanceof String && LAYERS.contains(k)).distinct().toList();
        Map<String, Object> as = Read.of("id", Read.get(m, "id"), "name", called, "w", w, "h", h, "shapes", list, "pins", pins);
        if (order.size() == LAYERS.size()) as.put("order", order);
        Object trace = Read.get(m, "trace");
        if (Read.get(trace, "f") instanceof String f && PICTURE.matcher(f).matches()) as.put("trace", Read.of("f", f, "on", !Boolean.FALSE.equals(Read.get(trace, "on")), "op", MapShapes.number(Read.get(trace, "op"), 0.05, 1, 0.35)));
        shapes(cuts.list(Read.get(m, "shapes"), MOST_SHAPES, () -> "shapes " + where), list, -longest, 3 * longest, where);
        pins(cuts.list(Read.get(m, "pins"), MOST_PINS, () -> "pins " + where), pins, Read.get(m, "id"), locations);
        return as;
    }

    private void shapes(List<Object> raw, List<Object> out, double low, double high, String where) {
        Set<Object> ids = new HashSet<>();
        for (Object s : raw) {
            Map<String, Object> x = shapes.one(s, low, high, where);
            if (x != null && ids.add(x.get("id"))) out.add(x);
        }
    }

    /** One pin per location on each map, as fractions of its size. */
    private static void pins(List<Object> raw, List<Object> out, Object map, Set<String> locations) {
        Set<Object> ids = new HashSet<>(), pinned = new HashSet<>();
        for (Object p : raw) {
            Object id = Read.get(p, "id"), place = Read.get(p, SceneFields.PLACE), x = Read.get(p, "x"), y = Read.get(p, "y"), to = Read.get(p, "to");
            if (!Known.id(id) || ids.contains(id) || !(place instanceof String) || !locations.contains(place) || pinned.contains(place) || !Js.finite(x) || !Js.finite(y)) continue;
            ids.add(id);
            pinned.add(place);
            Map<String, Object> as = Read.of("id", id, SceneFields.PLACE, place, "x", fraction(x), "y", fraction(y));
            if (Known.id(to) && !to.equals(map)) as.put("to", to);
            out.add(as);
        }
    }

    private static Number fraction(Object v) { return Js.number(Math.floor(Math.max(0, Math.min(1, ((Number) v).doubleValue())) * 10000 + 0.5) / 10000); }

    List<Object> pieces(Object raw) {
        List<Object> out = new ArrayList<>();
        Set<Object> ids = new HashSet<>();
        for (Object p : cuts.list(raw, MOST_PIECES, () -> "pieces of your own for maps")) {
            if (!Known.id(Read.get(p, "id")) || ids.contains(Read.get(p, "id"))) continue;
            List<Object> list = new ArrayList<>();
            shapes(cuts.list(Read.get(p, "shapes"), MOST_PIECE_SHAPES, () -> "shapes in a piece of your own"), list, -20000, 20000, "in a piece of your own");
            if (list.isEmpty()) continue;
            ids.add(Read.get(p, "id"));
            String name = Js.cut(Js.trim(Read.text(Read.get(p, "name"))), NAME);
            out.add(Read.of("id", Read.get(p, "id"), "name", name.isEmpty() ? "Piece" : name, "shapes", list));
        }
        return out;
    }
}
