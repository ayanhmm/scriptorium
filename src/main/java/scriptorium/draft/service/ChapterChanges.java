package scriptorium.draft.service;

import scriptorium.fields.CharacterFields;
import scriptorium.fields.DetailFields;
import scriptorium.fields.StoryFields;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** What a chapter moved or taken away means for the arcs it is in, the names and belongings used over a stretch of chapters, and the callbacks on it. */
final class ChapterChanges {
    private static final List<String> ARCS = List.of(StoryFields.ARCS, StoryFields.SUBARCS);

    private final Map<String, Object> story;

    ChapterChanges(Map<String, Object> story) { this.story = story; }

    /** Before it moves: an arc that began or ended on it keeps the chapters that were really in it, instead of stretching to wherever it lands. */
    void moving(String id) {
        List<String> ids = ids();
        for (String k : ARCS) {
            for (Map<String, Object> g : maps(story.get(k))) {
                int a = ids.indexOf(g.get("from")), b = ids.indexOf(g.get("to")), first = Math.min(a, b), last = Math.max(a, b);
                if (first == last || !(id.equals(g.get("from")) || id.equals(g.get("to")))) continue;
                g.put("from", ids.get(id.equals(ids.get(first)) ? first + 1 : first));
                g.put("to", ids.get(id.equals(ids.get(last)) ? last - 1 : last));
            }
        }
    }

    /** Before it goes: an arc that was only this chapter goes with it; the others, and the stretches, shrink; its callbacks go. */
    void removing(String id) {
        for (String k : ARCS) story.put(k, new ArrayList<>(maps(story.get(k)).stream().filter(g -> !(id.equals(g.get("from")) && id.equals(g.get("to")))).toList()));
        moving(id);
        List<String> ids = ids();
        int at = ids.indexOf(id);
        String before = at > 0 ? ids.get(at - 1) : null, after = at + 1 < ids.size() ? ids.get(at + 1) : null;
        for (String k : List.of(StoryFields.ENTITIES, StoryFields.WEAPONS, StoryFields.PLACES)) for (Map<String, Object> thing : maps(story.get(k))) for (String s : List.of(CharacterFields.ALIASES, CharacterFields.ARMS)) shrink(thing, s, id, before, after);
        for (Map<String, Object> l : maps(story.get(StoryFields.LINKS))) {
            if (id.equals(Json.map(l.get("a")).get("m")) || id.equals(Json.map(l.get("b")).get("m"))) callbackGone((String) l.get("id"));
        }
        story.put(StoryFields.LINKS, new ArrayList<>(maps(story.get(StoryFields.LINKS)).stream().filter(l -> !id.equals(Json.map(l.get("a")).get("m")) && !id.equals(Json.map(l.get("b")).get("m"))).toList()));
    }

    private static void shrink(Map<String, Object> thing, String what, String id, String before, String after) {
        if (thing.get(what) == null) return;
        List<Object> left = new ArrayList<>();
        for (Map<String, Object> a : maps(thing.get(what))) {
            boolean from = id.equals(a.get("m")), to = id.equals(a.get("to"));
            if (from && (to || after == null)) continue;   // (used only in it)
            if (from) a.put("m", after);
            if (to && before == null) a.remove("to");
            else if (to) a.put("to", before);
            left.add(a);
        }
        if (left.isEmpty()) thing.remove(what);
        else thing.put(what, left);
    }

    /** The words that were tied to a callback go back to plain text, in every text. */
    void callbackGone(String link) {
        Pattern tied = Pattern.compile("\\[([^\\[\\]\\n]{1,600})\\]\\(#f:" + Pattern.quote(link) + "\\)");
        for (Object e : Json.map(story.get(StoryFields.DETAILS)).values()) {
            Map<String, Object> entry = Json.map(e), texts = Json.map(entry.get("text")), scenes = Json.map(entry.get(DetailFields.SCENES));
            if (texts != null) texts.replaceAll((column, t) -> t instanceof String s ? tied.matcher(s).replaceAll("$1") : t);
            if (scenes != null) for (Object l : scenes.values()) for (Map<String, Object> s : maps(l)) if (s.get("text") instanceof String t) s.put("text", tied.matcher(t).replaceAll("$1"));
        }
    }

    private List<String> ids() { return maps(story.get(StoryFields.MOMENTS)).stream().map(m -> (String) m.get("id")).toList(); }

    private static List<Map<String, Object>> maps(Object list) { return Json.listOrEmpty(list).stream().map(Json::map).toList(); }
}
