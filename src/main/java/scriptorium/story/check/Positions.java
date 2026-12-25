package scriptorium.story.check;

import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Who and what is where from which chapter on; and the filters. */
final class Positions {
    private Positions() {}

    static List<Object> characters(Object raw, Known known) {
        List<Object> out = new ArrayList<>();
        Set<List<String>> seen = new HashSet<>();
        for (Object k : Json.listOrEmpty(raw)) {
            Object e = Read.get(k, "e"), m = Read.get(k, "m"), p = Read.get(k, "p");
            if (!Known.has(known.characters, e) || !Known.has(known.chapters, m) || !place(p, known)) throw new BadStory("a position points at something that does not exist");
            if (!seen.add(at(e, m, k))) throw new BadStory("a character has two positions at the same chapter");
            out.add(scene(k, Read.of("e", e, "m", m, "p", p)));
        }
        return out;
    }

    static List<Object> belongings(Object raw, Known known) {
        List<Object> out = new ArrayList<>();
        Set<List<String>> seen = new HashSet<>();
        for (Object k : Json.listOrEmpty(raw)) {
            Object w = Read.get(k, "w"), m = Read.get(k, "m"), p = Read.get(k, "p");
            if (!Known.has(known.belongings, w) || !Known.has(known.chapters, m)) throw new BadStory("a belonging position points at something that does not exist");
            if (!seen.add(at(w, m, k))) throw new BadStory("a belonging has two positions at the same chapter");
            if (Json.map(k).containsKey("h")) {
                Object holder = Read.get(k, "h");
                if (!Known.has(known.characters, holder)) throw new BadStory("a belonging is held by someone who does not exist");
                out.add(scene(k, Read.of("w", w, "m", m, "h", holder)));
            } else if (place(p, known)) out.add(scene(k, Read.of("w", w, "m", m, "p", p)));
            else throw new BadStory("a belonging position needs a location or a holder");
        }
        return out;
    }

    static List<Object> filters(Object raw, Known known) {
        List<Object> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Object f : Json.listOrEmpty(raw)) {
            if (Json.map(f) == null && !(f instanceof List)) continue;
            String id = Read.must(Read.get(f, "id"), "filter id", 20);
            if (!Known.id(id) || !seen.add(id)) throw new BadStory("bad or duplicate filter id");
            out.add(Read.of("id", id, "name", Read.label(Read.get(f, "name"), id, 40), "members", Json.listOrEmpty(Read.get(f, "members")).stream().filter(known::someone).toList()));
        }
        return out;
    }

    /** A location, or "" for gone. */
    private static boolean place(Object p, Known known) { return p instanceof String s && (s.isEmpty() || known.locations.contains(s)); }

    private static List<String> at(Object who, Object chapter, Object k) { return List.of(Js.key(who), Js.key(chapter), Read.text(Read.get(k, "s"))); }

    /** A position of one scene only says which. */
    private static Map<String, Object> scene(Object from, Map<String, Object> to) {
        if (Known.id(Read.get(from, "s"))) to.put("s", Read.get(from, "s"));
        return to;
    }
}
