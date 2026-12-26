package scriptorium.story.check;

import scriptorium.fields.CharacterFields;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** The groups, characters, locations and belongings, and what each character carries. */
final class Things {
    private static final List<Object> USUAL_GROUPS = List.of(
            Read.of("id", "main", "label", "Main characters", "kind", "char", "slot", 1L, "color", "", "icon", "circle"),
            Read.of("id", "support", "label", "Supporting characters", "kind", "char", "slot", 2L, "color", "", "icon", "square"),
            Read.of("id", "antag", "label", "Antagonists", "kind", "char", "slot", 3L, "color", "", "icon", "invtriangle"),
            Read.of("id", "other", "label", "Others", "kind", "char", "slot", 8L, "color", "", "icon", "ring"));
    private static final Set<String> KINDS = Set.of("char", "weapon", "place");
    private static final int MOST_ALIASES = 60, MOST_CARRIED = 200;

    private Things() {}

    static List<Object> groups(Object raw, Known known) {
        List<Object> out = new ArrayList<>();
        for (Object g : Json.listOrEmpty(raw).isEmpty() ? USUAL_GROUPS : Json.listOrEmpty(raw)) {
            if (Json.map(g) == null && !(g instanceof List)) continue;
            String id = Read.must(Read.get(g, "id"), "group id", 20);
            if (!Known.id(id) || known.groups.containsKey(id)) throw new BadStory("bad or duplicate group id");
            Object kind = Read.get(g, "kind"), slot = Read.get(g, "slot"), icon = Read.get(g, "icon"), shape = Read.get(g, "shape");
            String k = kind instanceof String s && KINDS.contains(s) ? s : "char";
            boolean slotOk = Js.whole(slot) && ((Number) slot).doubleValue() >= 0 && ((Number) slot).doubleValue() <= 8;
            known.groups.put(id, k);
            if (known.firstGroup == null && k.equals("char")) known.firstGroup = id;
            out.add(Read.of("id", id, "label", Read.label(Read.get(g, "label"), id, 40), "kind", k, "slot", slotOk ? ((Number) slot).longValue() : 0L,
                    "color", Known.colour(Read.get(g, "color")) ? Read.lower(Read.get(g, "color")) : "",
                    "icon", icon instanceof String i && !i.isEmpty() ? Js.cut(i, 24) : shape instanceof String s ? Js.cut(s, 24) : "circle"));
        }
        if (known.firstGroup == null) {
            out.add(new LinkedHashMap<>(Json.map(USUAL_GROUPS.get(3))));
            known.groups.put("other", "char");
            known.firstGroup = "other";
        }
        return out;
    }

    static List<Object> characters(Object raw, Known known) {
        List<Object> out = new ArrayList<>();
        for (Object e : Json.listOrEmpty(raw)) {
            String id = Js.trim(Read.must(Read.get(e, "id"), "character name", 60));
            Read.notReserved(id, "the character name");
            if (id.isEmpty() || known.characters.contains(id)) throw new BadStory("duplicate or empty character name " + Js.json(id));
            Object colour = Read.get(e, "color");
            if (colour != null && !colour.equals("") && !Known.colour(colour)) throw new BadStory("bad colour for " + id);
            known.characters.add(id);
            Map<String, Object> as = Read.of("id", id, "name", id, CharacterFields.GROUP, "char".equals(group(e, known)) ? Read.get(e, CharacterFields.GROUP) : known.firstGroup, CharacterFields.ROLE, Read.mustOrNone(Read.get(e, CharacterFields.ROLE), CharacterFields.ROLE, 120));
            if (Known.colour(colour)) as.put("color", Read.lower(colour));
            look(e, as, known);
            out.add(as);
        }
        return out;
    }

    static List<Object> locations(Object raw, Known known) {
        List<Object> out = new ArrayList<>();
        Set<String> names = new HashSet<>();
        for (Object p : Json.listOrEmpty(raw)) {
            String id = Read.must(Read.get(p, "id"), "location id", 20), name = Js.trim(Read.must(Read.get(p, "name"), "location name", 80));
            if (!Known.id(id) || known.locations.contains(id)) throw new BadStory("bad or duplicate location id");
            if (name.isEmpty() || !names.add(Read.lower(name))) throw new BadStory("duplicate or empty location name " + Js.json(name));
            known.locations.add(id);
            Map<String, Object> as = Read.of("id", id, "name", name, CharacterFields.GROUP, "place".equals(group(p, known)) ? Read.get(p, CharacterFields.GROUP) : "");
            aliases(p, as, known);
            out.add(as);
        }
        return out;
    }

    static List<Object> belongings(Object raw, Known known) {
        List<Object> out = new ArrayList<>();
        for (Object w : Json.listOrEmpty(raw)) {
            String id = Js.trim(Read.must(Read.get(w, "id"), "belonging name", 80));
            Read.notReserved(id, "the belonging name");
            if (id.isEmpty() || known.belongings.contains(id)) throw new BadStory("duplicate or empty belonging name " + Js.json(id));
            if (known.characters.contains(id)) throw new BadStory("a belonging and a character are both called " + Js.json(id));
            known.belongings.add(id);
            Map<String, Object> as = Read.of("id", id, "note", Read.mustOrNone(Read.get(w, "note"), "note", 600), CharacterFields.GROUP, "weapon".equals(group(w, known)) ? Read.get(w, CharacterFields.GROUP) : "");
            look(w, as, known);
            out.add(as);
        }
        return out;
    }

    /** What each character carries, each for a stretch of chapters (several at once are fine). raw: the characters as they came, in the same order. */
    static void carried(Object raw, List<Object> characters, Known known, Cuts cuts) {
        for (int i = 0; i < characters.size(); i++) {
            Map<String, Object> as = Json.map(characters.get(i));
            List<Object> out = new ArrayList<>();
            for (Object a : cuts.list(Read.get(Json.listOrEmpty(raw).get(i), CharacterFields.ARMS), MOST_CARRIED, () -> "belongings held by “" + as.get("id") + "”")) {
                if (!Known.has(known.belongings, Read.get(a, "w")) || !Known.has(known.chapters, Read.get(a, "m"))) continue;
                Map<String, Object> o = Read.of("w", Read.get(a, "w"), "m", Read.get(a, "m"));
                until(a, o, known);
                if (!out.contains(o)) out.add(o);
            }
            if (!out.isEmpty()) as.put(CharacterFields.ARMS, out);
        }
    }

    private static String group(Object thing, Known known) { return known.groups.get(Js.key(Read.get(thing, CharacterFields.GROUP))); }

    /** Its small picture on the chart, and its other names. */
    private static void look(Object from, Map<String, Object> to, Known known) {
        if (Read.get(from, "mini") instanceof String m && Known.MINI.matcher(m).matches()) to.put("mini", m);
        if (Known.colour(Read.get(from, "miniColor"))) to.put("miniColor", Read.lower(Read.get(from, "miniColor")));
        aliases(from, to, known);
    }

    /** Other names, each from a chapter (to another, or to the end); one without chapters is just another name. */
    private static void aliases(Object from, Map<String, Object> to, Known known) {
        List<Object> out = new ArrayList<>();
        for (Object a : Json.listOrEmpty(Read.get(from, CharacterFields.ALIASES))) {
            Map<String, Object> m = Json.map(a);
            String name = m == null ? "" : Js.trim(Read.text(m.get("name")));
            if (name.isEmpty() || (m.containsKey("m") && !Known.has(known.chapters, m.get("m")))) continue;
            Map<String, Object> o = Read.of("name", Js.cut(name, 60));
            if (m.containsKey("m")) {
                o.put("m", m.get("m"));
                until(a, o, known);
            }
            if (out.size() < MOST_ALIASES) out.add(o);
        }
        if (!out.isEmpty()) to.put(CharacterFields.ALIASES, out);
    }

    private static void until(Object from, Map<String, Object> to, Known known) {
        if (Read.get(from, "to") instanceof String t && known.chapters.contains(t)) to.put("to", t);
    }
}
