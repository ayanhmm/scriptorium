package scriptorium.story.check;

import scriptorium.fields.StoryFields;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The chapters, the arcs and sub-arcs over them, and the storylines. */
final class Chapters {
    private static final Pattern OLD_TITLE = Pattern.compile("Episode ([0-9]+)");
    private static final List<String> COLOURS = List.of("#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#6250d6", "#e34948");
    private static final int MOST_SPANS = 300, MOST_STORYLINES = 80;

    private Chapters() {}

    /** An arc or sub-arc, and the numbers of its first and last chapter. */
    private record Span(Map<String, Object> as, int from, int to) {}

    static List<Object> chapters(Object raw, Known known) {
        List<Object> out = new ArrayList<>();
        for (Object m : Json.listOrEmpty(raw)) {
            String id = Read.must(Read.get(m, "id"), "episode id", 20);
            if (!Known.id(id) || !known.chapters.add(id)) throw new BadStory("bad or duplicate episode id");
            String title = Read.mustOrNone(Read.get(m, "title"), "episode title", 120);
            Matcher old = OLD_TITLE.matcher(title);
            out.add(Read.of("id", id, "title", old.matches() ? "Chapter " + old.group(1) : title));
        }
        return out;
    }

    /** {arcs, subarcs}: no overlaps in a row, and a sub-arc never crosses the edge of an arc. */
    static Map<String, Object> spans(List<Object> chapters, Object arcs, Object subarcs) {
        Map<String, Integer> at = new HashMap<>();
        for (Object c : chapters) at.put((String) Read.get(c, "id"), at.size());
        List<Span> a = row(arcs, chapters, at), s = row(subarcs, chapters, at);
        s.removeIf(x -> a.stream().anyMatch(y -> x.from <= y.to && x.to >= y.from && !(x.from >= y.from && x.to <= y.to)));
        return Read.of(StoryFields.ARCS, a.stream().map(Span::as).toList(), StoryFields.SUBARCS, s.stream().map(Span::as).toList());
    }

    private static List<Span> row(Object raw, List<Object> chapters, Map<String, Integer> at) {
        Set<String> seen = new HashSet<>();
        List<Span> all = new ArrayList<>(), out = new ArrayList<>();
        for (Object o : Json.listOrEmpty(raw).stream().limit(MOST_SPANS).toList()) {
            Integer from = at.get(Js.key(Read.get(o, "from"))), to = at.get(Js.key(Read.get(o, "to")));
            if (!Known.id(Read.get(o, "id")) || from == null || to == null || !seen.add((String) Read.get(o, "id"))) continue;
            int first = Math.min(from, to), last = Math.max(from, to);
            Map<String, Object> as = Read.of("id", Read.get(o, "id"), "name", Js.cut(Read.text(Read.get(o, "name")), 80),
                    "from", Read.get(chapters.get(first), "id"), "to", Read.get(chapters.get(last), "id"));
            if (Known.colour(Read.get(o, "color"))) as.put("color", Read.lower(Read.get(o, "color")));
            description(o, as);
            all.add(new Span(as, first, last));
        }
        all.sort(Comparator.comparingInt(Span::from));
        for (Span s : all) if (out.isEmpty() || s.from > out.get(out.size() - 1).to) out.add(s);
        return out;
    }

    static List<Object> storylines(Object raw, Known known, Cuts cuts) {
        List<Object> out = new ArrayList<>();
        int i = -1;
        for (Object o : cuts.list(raw, MOST_STORYLINES, () -> "storylines")) {
            i++;
            if (!Known.id(Read.get(o, "id")) || !known.storylines.add((String) Read.get(o, "id"))) continue;
            String id = (String) Read.get(o, "id");
            Map<String, Object> as = Read.of("id", id, "name", Read.label(Read.get(o, "name"), id, 60),
                    "color", Known.colour(Read.get(o, "color")) ? Read.lower(Read.get(o, "color")) : COLOURS.get(i % COLOURS.size()));
            description(o, as);
            out.add(as);
        }
        return out;
    }

    private static void description(Object from, Map<String, Object> to) {
        String d = Js.trim(Read.text(Read.get(from, "desc")));
        if (!d.isEmpty()) to.put("desc", Js.cut(d, 400));
    }
}
