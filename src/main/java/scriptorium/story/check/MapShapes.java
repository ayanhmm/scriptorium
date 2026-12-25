package scriptorium.story.check;

import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** One shape on a map: a rectangle, an ellipse, a line through points, a label, or a symbol from a pack. */
final class MapShapes {
    private static final List<String> LINES = List.of("river", "road", "path", "border", "wall");
    private static final int MOST_POINTS = 2000, LABEL = 120;

    private final Cuts cuts;

    MapShapes(Cuts cuts) { this.cuts = cuts; }

    /** The shape, checked; null when it is not one. */
    Map<String, Object> one(Object s, double low, double high, String where) {
        Object kind = Read.get(s, "k"), layer = Read.get(s, "l");
        if (!Known.id(Read.get(s, "id")) || !(layer instanceof String) || !Maps.LAYERS.contains(layer) || !(kind instanceof String)) return null;
        Map<String, Object> x = Read.of("id", Read.get(s, "id"), "l", layer, "k", kind, "fill", "none".equals(Read.get(s, "fill")) ? "none" : colour(Read.get(s, "fill"), "#888888"),
                "stroke", colour(Read.get(s, "stroke"), "#333333"), "sw", number(Read.get(s, "sw"), 0, 40, 0));
        boolean ok = switch ((String) kind) {
            case "rect" -> numbers(s, x, low, high, "x", "y") && numbers(s, x, 0, high, "w", "h", "r");
            case "ellipse" -> numbers(s, x, low, high, "cx", "cy") && numbers(s, x, 0, high, "rx", "ry");
            case "path" -> line(s, x, low, high, where);
            case "label" -> label(s, x, low, high, where);
            case "sym" -> symbol(s, x, low, high);
            default -> false;
        };
        return ok ? x : null;
    }

    private boolean line(Object s, Map<String, Object> x, double low, double high, String where) {
        List<Object> points = new ArrayList<>();
        for (Object q : cuts.list(Read.get(s, "p"), MOST_POINTS, () -> "points in one line " + where)) {
            List<Object> p = Json.listOrEmpty(q);
            if (p.size() == 2 && Js.finite(p.get(0)) && Js.finite(p.get(1))) points.add(List.of(number(p.get(0), low, high, 0), number(p.get(1), low, high, 0)));
        }
        x.put("p", points);
        x.put("c", Boolean.TRUE.equals(Read.get(s, "c")));
        x.put("s", Boolean.TRUE.equals(Read.get(s, "s")));
        x.put("st", Read.get(s, "st") instanceof String t && LINES.contains(t) ? t : "");
        return points.size() >= 2;
    }

    private boolean label(Object s, Map<String, Object> x, double low, double high, String where) {
        String t = Js.trim(cuts.text(Read.text(Read.get(s, "t")), LABEL, () -> "a label " + where));
        numbers(s, x, low, high, "x", "y");
        x.put("t", t);
        x.put("fs", number(Read.get(s, "fs"), 6, 200, 24));
        return !t.isEmpty();
    }

    /** Its parts in its own box (vb), drawn at x, y in w by h. */
    private static boolean symbol(Object s, Map<String, Object> x, double low, double high) {
        List<Object> parts = MapSymbols.parts(Read.get(s, "els")), box = Json.listOrEmpty(Read.get(s, "vb"));
        if (parts.isEmpty() || box.size() < 2 || !(box.get(0) instanceof Number a && a.doubleValue() > 0) || !(box.get(1) instanceof Number b && b.doubleValue() > 0)) return false;
        numbers(s, x, low, high, "x", "y");
        x.put("w", number(Read.get(s, "w"), 1, high, 40));
        x.put("h", number(Read.get(s, "h"), 1, high, 40));
        x.put("vb", List.of(number(a, 1, 100000, 100), number(b, 1, 100000, 100)));
        x.put("els", parts);
        x.put("name", Js.cut(Js.trim(Read.text(Read.get(s, "name"))), 80));
        return true;
    }

    private static boolean numbers(Object from, Map<String, Object> to, double low, double high, String... fields) {
        for (String f : fields) to.put(f, number(Read.get(from, f), low, high, 0));
        return true;
    }

    /** Between low and high, to one decimal; other when it is no number. */
    static Number number(Object v, double low, double high, double other) {
        return Js.number(Js.finite(v) ? Math.floor(Math.max(low, Math.min(high, ((Number) v).doubleValue())) * 10 + 0.5) / 10 : other);
    }

    private static String colour(Object v, String other) { return Known.colour(v) ? Read.lower(v) : other; }
}
