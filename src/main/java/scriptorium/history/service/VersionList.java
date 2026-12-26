package scriptorium.history.service;

import scriptorium.fields.SaveMarks;
import scriptorium.config.StorageRules;
import scriptorium.store.dao.VersionDao;
import scriptorium.util.Json;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;

/** What the History window asks for. */
final class VersionList {
    private final StorageRules rules;
    private final VersionDao versions;
    private final String tombFp;

    VersionList(StorageRules rules, VersionDao versions, String tombFp) {
        this.rules = rules;
        this.versions = versions;
        this.tombFp = tombFp;
    }

    /** The kept versions of these files, newest first: [{path, name, by, at, fp}] (a removal isn't listed). */
    List<Map<String, Object>> of(Path story, Object paths) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object p : Json.listOrEmpty(paths)) {
            if (!rules.isPiece(p) || !versions.readable(story, (String) p)) continue;   // (no folder on the way is a shortcut: review 2026-12-09 mac/web #23)
            for (String n : versions.names(story, (String) p)) {
                if (!rules.versionName.matcher(n).matches()) continue;
                Map<String, Object> o = versions.readObject(story, (String) p, n);
                if (o == null) o = Map.of();
                Matcher lm = rules.loggedVersion.matcher(n);
                boolean logged = lm.matches();
                if (logged && lm.group(2).equals(tombFp)) continue;
                Map<String, Object> v = new LinkedHashMap<>();
                v.put("path", p);
                v.put("name", n);
                v.put("by", Json.truthy(o.get(SaveMarks.BY)) ? String.valueOf(o.get(SaveMarks.BY)) : "");
                v.put("at", Json.truthy(o.get(SaveMarks.AT)) ? String.valueOf(o.get(SaveMarks.AT)) : "");
                v.put("fp", logged ? lm.group(2) : null);
                out.add(v);
            }
        }
        // by the name's UTC time, not _at (the page's own local time, with no zone): writers in other time zones share a story
        out.sort(Comparator.comparing((Map<String, Object> v) -> ((String) v.get("name")).substring(0, 15)).thenComparing(v -> (String) v.get("at")).thenComparing(v -> (String) v.get("name")).reversed());
        return out;
    }

    /** One kept version's text, or null (not one of this file's, or not UTF-8 text). */
    String text(Path story, Object p, Object name) {
        if (!rules.isPiece(p) || !(name instanceof String) || !rules.versionName.matcher((String) name).matches() || !versions.readable(story, (String) p)) return null;
        return versions.readText(story, (String) p, (String) name);
    }
}
