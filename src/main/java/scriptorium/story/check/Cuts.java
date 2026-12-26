package scriptorium.story.check;

import scriptorium.fields.StoryFields;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Supplier;

/** Every limit a story goes past, in words: a save can then refuse instead of cutting. What is past a limit is left out of the checked copy. */
final class Cuts {
    private final Map<String, Object> story;
    private final List<String> said = new ArrayList<>();

    Cuts(Map<String, Object> story) { this.story = story; }

    List<String> said() { return said; }

    /** The list, or its first n. */
    List<Object> list(Object raw, int n, Supplier<String> what) {
        List<Object> l = Json.listOrEmpty(raw);
        if (l.size() <= n) return l;
        said.add("there are " + l.size() + " " + what.get() + " (at most " + n + ")");
        return l.subList(0, n);
    }

    /** The text, or its first n characters. */
    String text(String s, int n, Supplier<String> what) {
        if (s.length() > n) said.add(what.get() + " is " + String.format(Locale.ENGLISH, "%,d", s.length()) + " characters long (at most " + String.format(Locale.ENGLISH, "%,d", n) + ")");
        return Js.cut(s, n);
    }

    /** What an entry is, in words. */
    String who(String key) {
        int at = key.indexOf(':');
        String kind = key.substring(0, at), id = key.substring(at + 1);
        if (kind.equals("episode")) {
            int i = 0;
            for (Object o : Json.listOrEmpty(story.get(StoryFields.MOMENTS))) {
                i++;
                Map<String, Object> m = Json.map(o);
                if (m != null && id.equals(m.get("id"))) return "chapter " + i + (Js.truthy(m.get("title")) ? " “" + Js.string(m.get("title")) + "”" : "");
            }
            return "a chapter";
        }
        if (kind.equals("place")) {
            for (Object o : Json.listOrEmpty(story.get(StoryFields.PLACES))) {
                Map<String, Object> p = Json.map(o);
                if (p != null && id.equals(p.get("id"))) return Js.truthy(p.get("name")) ? "“" + Js.string(p.get("name")) + "”" : "a location";
            }
            return "a location";
        }
        return "“" + id + "”";
    }
}
