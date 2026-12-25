package scriptorium.story.check;

import scriptorium.util.Js;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** What a story has, by id, filled in as it is checked: so that nothing points at something that isn't there. */
final class Known {
    static final Pattern ID = Pattern.compile("[A-Za-z0-9_-]{1,20}"), COLOUR = Pattern.compile("#[0-9a-fA-F]{6}"), MINI = Pattern.compile("[a-z0-9]{1,12}");

    final Set<String> chapters = new HashSet<>(), characters = new HashSet<>(), locations = new HashSet<>(), belongings = new HashSet<>(), storylines = new HashSet<>();
    /** Each group's kind: char, weapon or place. */
    final Map<String, String> groups = new LinkedHashMap<>();
    /** The group a character without one goes into. */
    String firstGroup;

    static boolean id(Object v) { return v instanceof String s && ID.matcher(s).matches(); }

    static boolean colour(Object v) { return v instanceof String s && COLOUR.matcher(s).matches(); }

    static boolean has(Set<String> ids, Object v) { return v != null && ids.contains(Js.key(v)); }

    /** A character or a belonging. */
    boolean someone(Object v) { return has(characters, v) || has(belongings, v); }

    /** Does this kind (char, weapon, place) have a thing with this id? */
    boolean thing(Object kind, Object id) { return has(kind.equals("char") ? characters : kind.equals("weapon") ? belongings : locations, id); }

    boolean entry(String kind, String id) { return kind.equals("episode") ? chapters.contains(id) : thing(kind, id); }
}
