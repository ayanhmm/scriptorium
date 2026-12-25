package scriptorium.story.check;

import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** A symbol's parts: plain shapes only, each attribute checked (no scripts, no links, no url(…), no text). */
final class MapSymbols {
    private static final Set<String> TAGS = Set.of("path", "circle", "ellipse", "rect", "line", "polyline", "polygon");
    private static final Set<String> NUMBERS = Set.of("cx", "cy", "r", "rx", "ry", "x", "y", "width", "height", "x1", "y1", "x2", "y2", "stroke-width", "opacity", "fill-opacity", "stroke-opacity");
    private static final Pattern NUMBER = Pattern.compile("-?([0-9]+\\.?[0-9]*|\\.[0-9]+)([eE]-?[0-9]+)?"), SHORT_COLOUR = Pattern.compile("#[0-9a-fA-F]{3}");
    private static final Map<String, Pattern> SHAPED = Map.of(
            "d", Pattern.compile("[MmLlHhVvCcSsQqTtAaZz0-9eE.,+\\-" + Js.SPACES + "]{0,20000}"),
            "points", Pattern.compile("[0-9eE.,+\\-" + Js.SPACES + "]{0,20000}"),
            "stroke-linecap", Pattern.compile("butt|round|square"),
            "stroke-linejoin", Pattern.compile("miter|round|bevel"),
            "fill-rule", Pattern.compile("nonzero|evenodd"),
            "stroke-dasharray", Pattern.compile("[0-9.," + Js.SPACES + "]{1,60}"),
            "transform", Pattern.compile("(?=[\\s\\S]{0,300}\\z)(?:" + Js.SPACE + "*(?:matrix|translate|scale|rotate|skewX|skewY)\\([-0-9eE.,+" + Js.SPACES + "]*\\)" + Js.SPACE + "*)+"));
    private static final int MOST = 300;

    private MapSymbols() {}

    static List<Object> parts(Object raw) {
        List<Object> out = new ArrayList<>();
        for (Object e : Json.listOrEmpty(raw).stream().limit(MOST).toList()) {
            Map<String, Object> from = Json.map(Read.get(e, "a")), a = new LinkedHashMap<>();
            if (!(Read.get(e, "t") instanceof String tag) || !TAGS.contains(tag) || (from == null && !(Read.get(e, "a") instanceof List))) continue;
            for (String k : from == null ? List.<String>of() : Js.names(from)) {
                String v = attribute(k, from.get(k));
                if (v != null) a.put(k, v);
            }
            out.add(Read.of("t", tag, "a", a));
        }
        return out;
    }

    private static String attribute(String name, Object raw) {
        if (Js.key(raw) == null) return null;
        String v = Js.trim(Js.key(raw));
        if (NUMBERS.contains(name)) return NUMBER.matcher(v).matches() ? v : null;
        if (name.equals("fill") || name.equals("stroke")) {
            if (Known.colour(v)) return v.toLowerCase(Locale.ROOT);
            if (SHORT_COLOUR.matcher(v).matches()) return ("#" + v.charAt(1) + v.charAt(1) + v.charAt(2) + v.charAt(2) + v.charAt(3) + v.charAt(3)).toLowerCase(Locale.ROOT);
            return v.equals("none") ? "none" : null;
        }
        return SHAPED.containsKey(name) && SHAPED.get(name).matcher(v).matches() ? v : null;
    }
}
