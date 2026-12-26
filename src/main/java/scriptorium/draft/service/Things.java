package scriptorium.draft.service;

import scriptorium.fields.CharacterFields;
import scriptorium.fields.DetailFields;
import scriptorium.fields.SceneFields;
import scriptorium.fields.StoryFields;
import scriptorium.util.Ids;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** Adds, changes and takes away one thing in a whole story, with everything that points at it. The story is checked afterwards ({@link Edits}). */
final class Things {
    /** What an address names, the story's list it is in, and how a new one's id begins. */
    private record In(String list, String kind, String prefix) {}

    private static final Map<String, In> LISTS = Map.of(
            "chapters", new In(StoryFields.MOMENTS, "episode", "m"), "locations", new In(StoryFields.PLACES, "place", "p"),
            "characters", new In(StoryFields.ENTITIES, "char", null), "belongings", new In(StoryFields.WEAPONS, "weapon", null),
            "storylines", new In(StoryFields.PLOTLINES, null, "l"), "relationships", new In(StoryFields.RELATIONS, null, "r"),
            "callbacks", new In(StoryFields.LINKS, null, "k"), StoryFields.ARCS, new In(StoryFields.ARCS, null, "a"), StoryFields.SUBARCS, new In(StoryFields.SUBARCS, null, "a"));

    private final Map<String, Object> story;

    Things(Map<String, Object> story) { this.story = story; }

    static final class NotThere extends RuntimeException {
        private static final long serialVersionUID = 1L;
    }

    static final class NotSo extends RuntimeException {
        private static final long serialVersionUID = 1L;

        NotSo(String why) { super(why); }
    }

    /** Answers the id of what was changed. */
    String change(String method, List<String> at, Map<String, Object> f) {
        String what = at.isEmpty() ? "" : at.get(0);
        if (what.equals("title") && at.size() == 1 && method.equals("PUT")) {
            Json.map(story.get(StoryFields.META)).put("title", f.get("title") instanceof String t ? t : "");
            return null;
        }
        if (what.equals("positions") && at.size() == 1) return position(method, f);
        if (what.equals(DetailFields.SCENES) && at.size() == (method.equals("POST") ? 2 : 3)) return item(method, scenes(at.get(1)), "s", at.size() == 3 ? at.get(2) : null, f);
        In in = LISTS.get(what);
        if (in == null) throw new NotThere();
        if (at.size() == 4 && at.get(2).equals("texts") && method.equals("PUT") && in.kind != null) return text(in, at.get(1), at.get(3), f.get("text"));
        if (at.size() != (method.equals("POST") ? 1 : 2)) throw new NotThere();
        String id = at.size() == 2 ? at.get(1) : null;
        if (in.prefix == null) return named(method, in, id, f);
        String done = item(method, list(in.list), in.prefix, id, f);
        if (method.equals("DELETE") && in.kind != null) takenAway(in.kind, done);
        return done;
    }

    /** After the check: what was asked that a story doesn't keep (a field it doesn't have, a place that isn't there), in words; null when all of it is there. */
    String notKept(List<String> at, String id, Map<String, Object> f) {
        In in = LISTS.get(at.get(0));
        if (id == null || at.contains("texts") || (in == null && !at.get(0).equals(DetailFields.SCENES))) return null;
        Map<String, Object> thing = find(in == null ? scenes(at.get(1)) : list(in.list), id);
        if (thing == null) return "that can't be added to the story: something it needs is missing or isn't there";
        for (Map.Entry<String, Object> e : f.entrySet()) {
            Object v = e.getValue();
            boolean empty = v == null || v.equals("") || v.equals(false) || (v instanceof List<?> l && l.isEmpty());
            if (!empty && !e.getKey().equals("after") && !thing.containsKey(e.getKey())) return "“" + e.getKey() + "” is not something this has, or its value can't be used";
        }
        return null;
    }

    /** A thing with an id of its own in this list. after: the id it goes behind ("" for the first place). */
    private String item(String method, List<Object> list, String prefix, String id, Map<String, Object> f) {
        Map<String, Object> thing = id == null ? new LinkedHashMap<>() : find(list, id);
        if (thing == null) throw new NotThere();
        ChapterChanges chapters = new ChapterChanges(story);
        if (method.equals("DELETE")) {
            if (prefix.equals("m")) chapters.removing(id);
            if (prefix.equals("k")) chapters.callbackGone(id);
            list.remove(thing);
            return id;
        }
        boolean added = id == null;
        if (added) {
            do id = prefix + Ids.hex(4); while (find(list, id) != null);
            thing.put("id", id);
            if (prefix.equals("s")) thing.put("text", "");
            list.add(thing);
        }
        put(thing, f);
        if (f.get("after") instanceof String after) {
            if (prefix.equals("m") && !added) chapters.moving(id);
            list.remove(thing);
            if (!after.isEmpty() && find(list, after) == null) throw new NotSo("there is nothing called " + after + " to put it after");
            list.add(after.isEmpty() ? 0 : list.indexOf(find(list, after)) + 1, thing);
        }
        return id;
    }

    /** A character or a belonging: its name is its id, so a new name is changed everywhere. */
    private String named(String method, In in, String id, Map<String, Object> f) {
        List<Object> list = list(in.list);
        Map<String, Object> thing = id == null ? new LinkedHashMap<>() : find(list, id);
        if (thing == null) throw new NotThere();
        if (method.equals("DELETE")) {
            list.remove(thing);
            takenAway(in.kind, id);
            return id;
        }
        String name = f.get("name") instanceof String n ? n.strip() : id;
        if (name == null || name.isEmpty()) throw new NotSo("it needs a name");
        if (!name.equals(id) && taken(name, id)) throw new NotSo("“" + name + "” is taken");
        put(thing, f);
        thing.put("id", name);
        if (id == null) list.add(thing);
        else if (!name.equals(id)) renamed(in.kind, id, name);
        return name;
    }

    /** Is a character or belonging other than this one called so already, in any capitals? */
    private boolean taken(String name, String except) {
        for (String l : List.of(StoryFields.ENTITIES, StoryFields.WEAPONS)) for (Object o : list(l)) if (name.equalsIgnoreCase((String) Json.map(o).get("id")) && !Json.map(o).get("id").equals(except)) return true;
        return false;
    }

    private String text(In in, String id, String column, Object text) {
        if (find(list(in.list), id) == null) throw new NotThere();
        if (!(text instanceof String)) throw new NotSo("text must be text");
        Json.map(entry(in.kind + ":" + id).computeIfAbsent("text", k -> new LinkedHashMap<>())).put(column, text);
        return id;
    }

    /** Who is where from this chapter (or one scene of it) on: {character or belonging, chapter, scene, place, holder}; place "" for gone. DELETE: that change of place is taken back. */
    private String position(String method, Map<String, Object> f) {
        boolean belonging = f.get("belonging") != null;
        String who = belonging ? "w" : "e";
        List<Object> list = list(belonging ? StoryFields.WKEYS : StoryFields.KEYS);
        Map<String, Object> k = new LinkedHashMap<>();
        k.put(who, f.get(belonging ? "belonging" : "character"));
        k.put("m", f.get("chapter"));
        boolean was = list.removeIf(o -> List.of(who, "m", "s").stream().allMatch(x -> Objects.equals(Json.map(o).get(x), x.equals("s") ? f.get("scene") : k.get(x))));
        if (method.equals("DELETE")) {
            if (!was) throw new NotThere();
            return null;
        }
        if (f.get("holder") != null) k.put("h", f.get("holder"));
        else k.put("p", f.getOrDefault(SceneFields.PLACE, ""));
        if (f.get("scene") != null) k.put("s", f.get("scene"));
        list.add(k);
        return null;
    }

    /** The fields given; null takes one away. */
    private static void put(Map<String, Object> thing, Map<String, Object> f) {
        f.forEach((k, v) -> {
            if (k.equals("id") || k.equals("after")) return;
            if (v == null) thing.remove(k);
            else thing.put(k, v);
        });
    }

    /** Everything that pointed at it goes too; the check drops the rest (appearances, callbacks, relationships, arcs). */
    private void takenAway(String kind, String id) {
        Json.map(story.get(StoryFields.DETAILS)).remove(kind + ":" + id);
        if (kind.equals("episode")) {
            for (String l : List.of(StoryFields.KEYS, StoryFields.WKEYS)) list(l).removeIf(k -> id.equals(Json.map(k).get("m")));
        } else if (kind.equals("char")) {
            list(StoryFields.KEYS).removeIf(k -> id.equals(Json.map(k).get("e")));
            list(StoryFields.WKEYS).removeIf(k -> id.equals(Json.map(k).get("h")));
        } else if (kind.equals("weapon")) list(StoryFields.WKEYS).removeIf(k -> id.equals(Json.map(k).get("w")));
        else for (String l : List.of(StoryFields.KEYS, StoryFields.WKEYS)) list(l).removeIf(k -> id.equals(Json.map(k).get("p")));
    }

    private void renamed(String kind, String was, String name) {
        Map<String, Object> details = Json.map(story.get(StoryFields.DETAILS));
        if (details.containsKey(kind + ":" + was)) details.put(kind + ":" + name, details.remove(kind + ":" + was));
        for (Object e : details.values()) for (Object a : Json.listOrEmpty(Json.map(e).get(DetailFields.APPEARS))) if (kind.equals(Json.map(a).get("k"))) swap(a, was, name, "id");
        for (Object k : list(StoryFields.KEYS)) if (kind.equals("char")) swap(k, was, name, "e");
        for (Object k : list(StoryFields.WKEYS)) swap(k, was, name, kind.equals("char") ? "h" : "w");
        for (Object e : list(StoryFields.ENTITIES)) for (Object a : Json.listOrEmpty(Json.map(e).get(CharacterFields.ARMS))) if (kind.equals("weapon")) swap(a, was, name, "w");
        for (Object r : list(StoryFields.RELATIONS)) swap(r, was, name, "a", "b");
        for (Object x : list(StoryFields.FILTERS)) Json.map(x).put("members", new ArrayList<>(Json.listOrEmpty(Json.map(x).get("members")).stream().map(m -> was.equals(m) ? name : m).toList()));
        Map<String, Object> placed = Json.map(story.get(StoryFields.RELPOS));
        if (placed.containsKey(was)) placed.put(name, placed.remove(was));
    }

    private static void swap(Object in, String was, String name, String... fields) {
        for (String f : fields) if (was.equals(Json.map(in).get(f))) Json.map(in).put(f, name);
    }

    private Map<String, Object> entry(String key) {
        return Json.map(Json.map(story.get(StoryFields.DETAILS)).computeIfAbsent(key, k -> new LinkedHashMap<>()));
    }

    private List<Object> scenes(String chapter) {
        if (find(list(StoryFields.MOMENTS), chapter) == null) throw new NotThere();
        String column = null;
        for (Object c : Json.listOrEmpty(Json.map(story.get(StoryFields.TABS)).get("episode"))) if (column == null && "plot".equals(Json.map(c).get("type"))) column = (String) Json.map(c).get("id");
        if (column == null) throw new NotSo("this story has no column for scenes");
        Map<String, Object> scenes = Json.map(entry("episode:" + chapter).computeIfAbsent(DetailFields.SCENES, k -> new LinkedHashMap<>()));
        scenes.putIfAbsent(column, new ArrayList<>());
        scenes.put(column, new ArrayList<>(Json.listOrEmpty(scenes.get(column))));
        return Json.list(scenes.get(column));
    }

    private List<Object> list(String name) {
        List<Object> l = new ArrayList<>(Json.listOrEmpty(story.get(name)));   // (some of the checked lists can't be changed)
        if (!(story.get(name) instanceof ArrayList)) story.put(name, l);
        return Json.list(story.get(name));
    }

    private static Map<String, Object> find(List<Object> list, String id) {
        for (Object o : list) if (Json.map(o) != null && id.equals(Json.map(o).get("id"))) return Json.map(o);
        return null;
    }
}
