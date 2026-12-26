package scriptorium.layout;

import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The rule that keeps the names of a story's stored fields in one place (package scriptorium.fields, since 2026-12-26):
 * one of these names written out as text anywhere else is a break. Generic names (id, title, text, name) are left out,
 * as they are just as often an answer's or a setting's, and "images", "chapters" and the kinds ("place") for the same reason.
 */
final class FieldRules {
    private FieldRules() {}

    static final Set<String> GUARDED = Set.of("meta", "moments", "arcs", "subarcs", "groups", "entities", "places", "weapons", "keys", "wkeys",
            "filters", "tabs", "plotlines", "links", "relations", "relpos", "details", "layout", "scenes", "notes", "appears", "snaps",
            "aliases", "arms", "_by", "_at", "_parent", "_merged", "_removed");
    private static final Pattern TEXT = Pattern.compile("\"([_a-z]+)\"");

    /** Each file and name written out as text, as "path "name"" (once per file and name). */
    static Set<String> check(List<Source> all) {
        Set<String> out = new TreeSet<>();
        for (Source s : all) {
            if (s.declared().equals("scriptorium.fields")) continue;
            Matcher m = TEXT.matcher(s.code());
            while (m.find()) if (GUARDED.contains(m.group(1))) out.add(s.path() + " \"" + m.group(1) + "\"");
        }
        return out;
    }
}
