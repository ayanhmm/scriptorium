package scriptorium.story.check;

import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import java.util.regex.Pattern;

/** The columns of the details panel, per kind; and what each later version of Scriptorium changed about them (tabsRev says which changes a story already has). */
final class Columns {
    static final List<String> KINDS = List.of("episode", "char", "weapon", "place");
    private static final List<String> THINGS = List.of("char", "weapon", "place");
    private static final Set<String> TYPES = Set.of("text", "plot", "notes", "images", "appearances", "aliases", "weapons", "owners", "foreshadow");
    private static final Pattern WEAPON = Pattern.compile("weapon", Pattern.CASE_INSENSITIVE);
    private static final Map<String, String> USUAL = Map.of(
            "episode", "premise|Premise|text,plot|Plot|plot,appears|Appearances|appearances,foreshadow|Callbacks|foreshadow,sidenotes|Side notes|notes",
            "char", "premise|Premise|text,aliases|Aliases|aliases,appearance|Appearance|text,abilities|Belongings & abilities|weapons,backstory|Backstory|text,notes|Notes|text,sidenotes|Side notes|notes,images|Pictures|images",
            "weapon", "premise|Premise|text,aliases|Aliases|aliases,appearance|Appearance|text,powers|Powers|text,owners|Owners|owners,notes|Notes|text,sidenotes|Side notes|notes,images|Pictures|images",
            "place", "premise|Premise|text,aliases|Aliases|aliases,appearance|Appearance|text,history|History|text,notes|Notes|text,sidenotes|Side notes|notes,images|Pictures|images");

    private final double rev;
    final Map<String, List<Map<String, Object>>> of = new LinkedHashMap<>();
    /** The text of a belonging's "history" column is now under "owners". */
    boolean ownersMoved;
    /** The kinds whose "summary" text is now under "premise". */
    final Set<String> premiseMoved = new HashSet<>();

    Columns(Object raw, Object tabsRev) {
        rev = Js.finite(tabsRev) ? ((Number) tabsRev).doubleValue() : 0;
        for (String kind : KINDS) {
            of.put(kind, own(Json.listOrEmpty(Read.get(raw, kind)), kind));
            if (rev < 2 && !kind.equals("episode") && !any(kind, x -> type(x, "notes"))) insert(kind, before(kind, "images"), "sidenotes", "Side notes", "notes");
        }
        bringUpToDate();
    }

    /** The column of a chapter that holds its scenes, or null. */
    String scenes() {
        for (Map<String, Object> x : of.get("episode")) if (type(x, "plot")) return (String) x.get("id");
        return null;
    }

    private static List<Map<String, Object>> own(List<Object> raw, String kind) {
        List<Map<String, Object>> out = new ArrayList<>();
        Set<Object> seen = new HashSet<>();
        for (Object t : raw) {
            if (!Known.id(Read.get(t, "id")) || !seen.add(Read.get(t, "id"))) continue;
            String id = (String) Read.get(t, "id");
            out.add(column(id, Read.label(Read.get(t, "label"), id, 40), Read.get(t, "type") instanceof String s && TYPES.contains(s) ? s : "text"));
        }
        if (out.isEmpty()) {
            for (String c : USUAL.get(kind).split(",")) {
                String[] p = c.split("\\|");
                out.add(column(p[0], p[1], p[2]));
            }
        }
        return out;
    }

    private void bringUpToDate() {
        List<Map<String, Object>> chapter = of.get("episode");
        if (rev < 3) oneNameEverywhere();
        if (rev < 4 && !any("episode", x -> type(x, "appearances"))) {
            int plot = at("episode", "plot");
            insert("episode", plot < 0 ? Math.min(1, chapter.size()) : plot + 1, "appears", "Appearances", "appearances");
        }
        if (rev < 7) for (String k : THINGS) if (!any(k, x -> type(x, "aliases"))) insert(k, Math.min(1, of.get(k).size()), "aliases", "Aliases", "aliases");
        if (rev < 8) for (Map<String, Object> x : of.get("char")) if (x.get("id").equals("abilities") && type(x, "text")) x.put("type", "weapons");
        if (rev < 10 && !any("episode", x -> type(x, "foreshadow"))) {
            int after = at("episode", "appearances") < 0 ? at("episode", "plot") : at("episode", "appearances");
            insert("episode", after < 0 ? chapter.size() : after + 1, "foreshadow", "Callbacks", "foreshadow");
        }
        if (rev < 11) for (List<Map<String, Object>> l : of.values()) for (Map<String, Object> x : l) belongings(x);
        if (rev < 12) for (Map<String, Object> x : chapter) if (type(x, "foreshadow") && x.get("label").equals("Foreshadowing")) x.put("label", "Callbacks");
        if (rev < 9) owners();
        if (rev < 6) for (String k : KINDS) premise(k);
    }

    /** The same id means the same column in every kind. */
    private void oneNameEverywhere() {
        for (Map<String, Object> x : of.get("episode")) if (x.get("id").equals("notes") && type(x, "notes") && !any("episode", y -> y.get("id").equals("sidenotes"))) x.put("id", "sidenotes");
        Map<Object, Map<String, Object>> first = new HashMap<>();
        for (String k : List.of("char", "weapon", "place", "episode")) {
            for (Map<String, Object> x : of.get(k)) {
                Map<String, Object> f = first.putIfAbsent(x.get("id"), x);
                if (f != null && f.get("type").equals(x.get("type"))) x.put("label", f.get("label"));
            }
        }
    }

    /** Weapons are called Belongings. */
    private static void belongings(Map<String, Object> x) {
        String l = (String) x.get("label");
        if (WEAPON.matcher(l).find()) x.put("label", l.replace("Weapons", "Belongings").replace("Weapon", "Belonging").replace("weapons", "belongings").replace("weapon", "belonging"));
    }

    private void owners() {
        for (Map<String, Object> x : of.get("weapon")) {
            if (!x.get("id").equals("history") || !type(x, "text")) continue;
            if (any("weapon", y -> y.get("id").equals("owners"))) return;
            x.put("id", "owners");
            x.put("type", "owners");
            if (x.get("label").equals("History & owners")) x.put("label", "Owners");
            ownersMoved = true;
            return;
        }
    }

    private void premise(String kind) {
        for (Map<String, Object> x : of.get(kind)) {
            if (!x.get("id").equals("summary") || !type(x, "text")) continue;
            if (any(kind, y -> y.get("id").equals("premise"))) return;
            x.put("id", "premise");
            if (x.get("label").equals("Summary")) x.put("label", "Premise");
            premiseMoved.add(kind);
            return;
        }
    }

    private static Map<String, Object> column(String id, String label, String type) { return Read.of("id", id, "label", label, "type", type); }

    private static boolean type(Map<String, Object> column, String type) { return type.equals(column.get("type")); }

    private boolean any(String kind, Predicate<Map<String, Object>> is) { return of.get(kind).stream().anyMatch(is); }

    private int at(String kind, String type) {
        List<Map<String, Object>> l = of.get(kind);
        for (int i = 0; i < l.size(); i++) if (type(l.get(i), type)) return i;
        return -1;
    }

    private int before(String kind, String type) { return at(kind, type) < 0 ? of.get(kind).size() : at(kind, type); }

    private void insert(String kind, int at, String id, String label, String type) {
        StringBuilder free = new StringBuilder(id);
        while (any(kind, x -> x.get("id").equals(free.toString()))) free.append('x');
        of.get(kind).add(at, column(free.toString(), label, type));
    }
}
