package scriptorium.sharing.service;

import scriptorium.config.StorageRules;
import scriptorium.history.api.History;
import scriptorium.store.dao.SyncCopyDao;
import scriptorium.util.Fingerprints;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;

/** Lost saves' cousins: the "x 2.json" a syncing service makes when two computers changed a file. */
final class SyncCopies {
    private final StorageRules rules;
    private final History history;
    private final SyncCopyDao files;

    SyncCopies(StorageRules rules, History history, SyncCopyDao files) {
        this.rules = rules;
        this.history = history;
        this.files = files;
    }

    /** A conflicted copy's path: a copy of a story file, in the story folder or one of its piece folders. Answers the file it is a copy of. */
    String originalOf(Object c) {
        if (!(c instanceof String)) return null;
        String s = (String) c;
        if (s.chars().filter(ch -> ch == '/').count() > 1) return null;
        String d = s.contains("/") ? s.substring(0, s.indexOf('/')) : "", n = s.contains("/") ? s.substring(s.indexOf('/') + 1) : s;
        Matcher m = rules.conflictedCopy.matcher(n);
        if (!m.matches() || (!d.isEmpty() && !rules.pieceDirs.contains(d)) || rules.piecePath.matcher(s).matches()) return null;
        String rel = (d.isEmpty() ? "" : d + "/") + m.group(1) + ".json";
        return rules.piecePath.matcher(rel).matches() ? rel : null;
    }

    List<Map<String, Object>> of(Path story) {
        List<Map<String, Object>> out = new ArrayList<>();
        List<String> dirs = new ArrayList<>(List.of(""));
        dirs.addAll(rules.pieceDirs);
        for (String d : dirs) {
            String pre = d.isEmpty() ? "" : d + "/";
            for (String n : files.names(story, d)) {
                Matcher m = rules.conflictedCopy.matcher(n);
                if (!m.matches() || rules.piecePath.matcher(pre + n).matches() || !rules.piecePath.matcher(pre + m.group(1) + ".json").matches() || !files.isFile(story, pre + n)) continue;
                String rel = pre + m.group(1) + ".json";
                Map<String, Object> r = new LinkedHashMap<>();
                r.put("path", rel);
                r.put("copy", pre + n);
                r.put("base", base(story, rel, files.read(story, pre + n)));
                out.add(r);
            }
        }
        return out;
    }

    /** The kept version the copy was built on, "@current" for the one in use, or null. */
    private String base(Path story, String rel, byte[] copy) {
        List<String> par = history.parentsOf(copy == null ? new byte[0] : copy);
        if (par.isEmpty()) return null;
        String base = history.newestKept(story, rel, par.get(0));
        byte[] cur = files.read(story, rel);
        if (cur != null && cur.length > 0 && Fingerprints.of(cur).equals(par.get(0))) base = "@current";   // built on the version in use: that is what it changed
        return base;
    }
}
