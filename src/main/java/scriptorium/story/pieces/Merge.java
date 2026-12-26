package scriptorium.story.pieces;

import scriptorium.fields.StoryFields;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Merging someone else's change to one file of a story: what only one of the two changed is kept, field by field and item by
 * item; what both changed differently is an {@link Issue}, and this writer's is kept until they choose. The same as the page's mergePiece.
 */
public final class Merge {
    private final String piece, by;
    private final List<Issue> issues = new ArrayList<>();

    private Merge(String piece, String by) {
        this.piece = piece;
        this.by = by;
    }

    /** merged: the file as it should be now; null when it should go. */
    public record Merged(Map<String, Object> merged, List<Issue> issues) {}

    /** base: the file both started from; theirs: on disk now; ours: this writer's. null: no such file. by: who the other is. */
    public static Merged of(String piece, Map<String, Object> base, Map<String, Object> theirs, Map<String, Object> ours, String by) {
        Merge m = new Merge(piece, by);
        if (piece.startsWith("bodies/")) {   // texts merge paragraph by paragraph
            Map<String, Object> b = BodyIds.up(base);
            return new Merged(m.file(b, BodyIds.align(theirs, b), BodyIds.align(ours, b)), m.issues);
        }
        return new Merged(m.file(base, theirs, ours), m.issues);
    }

    private Map<String, Object> file(Map<String, Object> base, Map<String, Object> theirs, Map<String, Object> ours) {
        if (theirs == null && ours == null) return null;
        if (base == null) return theirs == null ? ours : ours == null ? theirs : Json.map(value(new LinkedHashMap<>(), theirs, ours, List.of()));
        if (theirs != null && ours != null) return Json.map(value(base, theirs, ours, List.of()));
        if (!Same.same(base, theirs == null ? ours : theirs)) issues.add(new Issue(piece, List.of(), ours, theirs, by));
        else return null;
        return ours;
    }

    private Object value(Object base, Object theirs, Object ours, List<String> path) {
        if (Same.same(ours, theirs) || Same.same(base, theirs)) return ours;
        if (Same.same(base, ours)) return theirs;
        if (ours instanceof Map && theirs instanceof Map) return fields(Json.map(base) == null ? Map.of() : Json.map(base), Json.map(theirs), Json.map(ours), path);
        if (ours instanceof List && theirs instanceof List) return items(Json.listOrEmpty(base), Json.list(theirs), Json.list(ours), path);
        String last = path.isEmpty() ? "" : path.get(path.size() - 1);
        if (piece.equals("data.json") && path.equals(List.of(StoryFields.META, "id"))) return theirs;   // (the story's hidden identity: whoever saved first named it)
        if (piece.startsWith("entries/") && (last.equals("words") || last.equals("preview"))) return ours;   // (worked out again from the text after the merge)
        issues.add(new Issue(piece, path, ours, theirs, by));
        return ours;
    }

    private Map<String, Object> fields(Map<String, Object> base, Map<String, Object> theirs, Map<String, Object> ours, List<String> path) {
        Map<String, Object> all = new LinkedHashMap<>(), out = new LinkedHashMap<>();
        for (Map<String, Object> side : List.of(ours, theirs, base)) for (String k : side.keySet()) all.put(k, k);
        for (String k : Js.names(all)) {
            Object v = value(Same.field(base, k), Same.field(theirs, k), Same.field(ours, k), and(path, k));
            if (v != Same.NONE) out.put(k, v);
        }
        return out;
    }

    /** Items with an id (or a position's character, chapter and scene) merge one by one; their new ones go after the one before them in their list. */
    private List<Object> items(List<Object> base, List<Object> theirs, List<Object> ours, List<String> path) {
        Map<String, Object> b = byId(base), t = byId(theirs), o = byId(ours);
        List<Object> out = new ArrayList<>();
        for (Object x : ours) {
            String id = Items.id(x);
            if (t.containsKey(id)) out.add(value(b.getOrDefault(id, Same.NONE), t.get(id), x, and(path, "#" + id)));
            else if (!b.containsKey(id)) out.add(x);
            else if (!Same.same(b.get(id), x)) {   // they removed it, this writer changed it
                issues.add(new Issue(piece, and(path, "#" + id), x, Same.NONE, by));
                out.add(x);
            }
        }
        for (int i = 0; i < theirs.size(); i++) {
            Object x = theirs.get(i);
            String id = Items.id(x);
            if (o.containsKey(id)) continue;
            if (!b.containsKey(id)) out.add(afterTheOneBefore(theirs, i, out), x);
            else if (!Same.same(b.get(id), x)) issues.add(new Issue(piece, and(path, "#" + id), Same.NONE, x, by));   // this writer removed it, they changed it
        }
        return inTheirOrder(base, theirs, ours, out, b, t, o);
    }

    private static int afterTheOneBefore(List<Object> theirs, int i, List<Object> out) {
        for (int j = i - 1; j >= 0; j--) {
            int k = Items.at(out, Items.id(theirs.get(j)));
            if (k >= 0) return k + 1;
        }
        return 0;
    }

    /** When only they moved items around, the items both have follow their order (this writer's own stay where they were). */
    private static List<Object> inTheirOrder(List<Object> base, List<Object> theirs, List<Object> ours, List<Object> out, Map<String, Object> b, Map<String, Object> t, Map<String, Object> o) {
        if (order(theirs, b).equals(order(base, t)) || !order(ours, b).equals(order(base, o))) return out;
        List<String> rank = new ArrayList<>(theirs.stream().map(Items::id).toList());
        List<Object> both = new ArrayList<>(out.stream().filter(x -> t.containsKey(Items.id(x))).toList());
        both.sort((x, y) -> Integer.compare(rank.lastIndexOf(Items.id(x)), rank.lastIndexOf(Items.id(y))));
        int next = 0;
        List<Object> r = new ArrayList<>();
        for (Object x : out) r.add(t.containsKey(Items.id(x)) ? both.get(next++) : x);
        return r;
    }

    private static List<String> order(List<Object> l, Map<String, Object> in) { return l.stream().map(Items::id).filter(in::containsKey).toList(); }

    private static Map<String, Object> byId(List<Object> l) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (Object x : l) m.put(Items.id(x), x);
        return m;
    }

    private static List<String> and(List<String> path, String next) {
        List<String> p = new ArrayList<>(path);
        p.add(next);
        return Collections.unmodifiableList(p);
    }
}
