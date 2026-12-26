package scriptorium.story.check;

import scriptorium.fields.DetailFields;
import scriptorium.story.check.StoryCheck.Limits;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** What is written on each chapter, character, belonging and location. */
final class Details {
    private static final Pattern KEY = Pattern.compile("(episode|char|weapon|place):([\\s\\S]+)"), PICTURE = Pattern.compile("[A-Za-z0-9][A-Za-z0-9._-]{0,79}");
    private static final Set<String> KINDS = Set.of("char", "weapon", "place"), AGES = Set.of("baby", "pre", "late", "adult", "old", "elder");
    private static final int MOST_COMMENTS = 100, MOST_PICTURES = 60, MOST_APPEARANCES = 600, MOST_AGES = 60;

    private final Known known;
    private final Cuts cuts;
    private final Limits limits;
    private final Columns columns;

    Details(Known known, Cuts cuts, Limits limits, Columns columns) {
        this.known = known;
        this.cuts = cuts;
        this.limits = limits;
        this.columns = columns;
    }

    Map<String, Object> all(Object raw) {
        Map<String, Object> out = new LinkedHashMap<>(), from = Json.map(raw);
        for (String key : from == null ? List.<String>of() : Js.names(from)) {
            Matcher m = KEY.matcher(key);
            Map<String, Object> v = Json.map(from.get(key));
            if (v == null || !m.matches() || !known.entry(m.group(1), m.group(2))) continue;
            Map<String, Object> o = one(v, key, m.group(1));
            if (o.values().stream().anyMatch(Json::truthy)) out.put(key, o);
        }
        return out;
    }

    private Map<String, Object> one(Map<String, Object> v, String key, String kind) {
        Map<String, Object> scenes = new Scenes(known, cuts, limits).all(v.get(DetailFields.SCENES), key), text = texts(v.get("text"), key);
        List<Object> notes = notes(v.get(DetailFields.NOTES), key), images = pictures(v.get(DetailFields.IMAGES), key);
        if (columns.premiseMoved.contains(kind)) move(text, "summary", "premise");
        if (columns.ownersMoved && kind.equals("weapon")) move(text, "history", "owners");
        return Read.of("text", text, DetailFields.NOTES, notes, DetailFields.IMAGES, images, DetailFields.SCENES, scenes, DetailFields.APPEARS, appearances(v.get(DetailFields.APPEARS), key));
    }

    private static void move(Map<String, Object> text, String from, String to) {
        if (text.containsKey(from) && !text.containsKey(to)) text.put(to, text.remove(from));
    }

    private Map<String, Object> texts(Object raw, String key) {
        Map<String, Object> out = new LinkedHashMap<>(), from = Json.map(raw);
        for (String column : from == null ? List.<String>of() : Js.names(from)) {
            if (Known.id(column) && from.get(column) instanceof String t && !Js.trim(t).isEmpty()) out.put(column, cuts.text(t, limits.text(), () -> "a text of " + cuts.who(key)));
        }
        return out;
    }

    private List<Object> notes(Object raw, String key) {
        List<Object> out = new ArrayList<>();
        for (Object n : cuts.list(raw, limits.notes(), () -> "side notes on " + cuts.who(key))) {
            if (!Known.id(Read.get(n, "id")) || !(Read.get(n, "text") instanceof String text)) continue;
            String named = "the side note “" + (Js.truthy(Read.get(n, "title")) ? Js.string(Read.get(n, "title")) : "untitled") + "” of ";
            Map<String, Object> as = Read.of("id", Read.get(n, "id"), "text", cuts.text(text, limits.note(), () -> named + cuts.who(key)));
            String title = Js.trim(Read.text(Read.get(n, "title")));
            if (!title.isEmpty()) as.put("title", Js.cut(title, 120));
            List<Object> comments = comments(cuts.list(Read.get(n, "comments"), MOST_COMMENTS, () -> "comments on " + named + cuts.who(key)), key);
            if (!comments.isEmpty()) as.put("comments", comments);
            out.add(as);
        }
        return out;
    }

    private List<Object> comments(List<Object> raw, String key) {
        List<Object> out = new ArrayList<>();
        Set<Object> seen = new HashSet<>();
        for (Object c : raw) {
            if (!(Read.get(c, "text") instanceof String t) || Js.trim(t).isEmpty() || !Known.id(Read.get(c, "id")) || !seen.add(Read.get(c, "id"))) continue;
            out.add(Read.of("id", Read.get(c, "id"), "text", cuts.text(t, 2000, () -> "a comment on a side note of " + cuts.who(key)), "at", Js.cut(Read.text(Read.get(c, "at")), 40)));
        }
        return out;
    }

    private List<Object> pictures(Object raw, String key) {
        List<Object> out = new ArrayList<>();
        for (Object p : cuts.list(raw, MOST_PICTURES, () -> "pictures on " + cuts.who(key))) {
            if (Read.get(p, "f") instanceof String f && PICTURE.matcher(f).matches()) out.add(Read.of("f", f, "cap", Js.cut(Read.text(Read.get(p, "cap")), 200)));
        }
        return out;
    }

    private List<Object> appearances(Object raw, String key) {
        List<Object> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Object a : cuts.list(raw, MOST_APPEARANCES, () -> "appearances listed for " + cuts.who(key))) {
            if (!(Read.get(a, "id") instanceof String id) || !(Read.get(a, "k") instanceof String k) || !KINDS.contains(k) || !known.thing(k, id) || !seen.add(k + ":" + id)) continue;
            Map<String, Object> as = Read.of("k", k, "id", id);
            if ("plot".equals(Read.get(a, "src"))) as.put("src", "plot");
            if (k.equals("char")) ages(a, as);
            List<String> via = Json.listOrEmpty(Read.get(a, "via")).stream().filter(q -> q instanceof String s && !Js.trim(s).isEmpty()).map(q -> Js.cut((String) q, 60)).limit(8).toList();
            if (!via.isEmpty()) as.put("via", via);
            out.add(as);
        }
        return out;
    }

    /** The life stage shown in this chapter, and in one scene of it. */
    private static void ages(Object from, Map<String, Object> to) {
        if (Read.get(from, "age") instanceof String a && AGES.contains(a)) to.put("age", a);
        Map<String, Object> scenes = Json.map(Read.get(from, "sages")), out = new LinkedHashMap<>();
        if (scenes == null) return;
        for (String s : Js.names(scenes).stream().limit(MOST_AGES).toList()) if (Known.id(s) && scenes.get(s) instanceof String a && AGES.contains(a)) out.put(s, a);
        if (!out.isEmpty()) to.put("sages", out);
    }
}
