package scriptorium.history.service;

import scriptorium.fields.SaveMarks;
import scriptorium.config.StorageRules;
import scriptorium.store.dao.VersionDao;
import scriptorium.util.Fingerprints;
import scriptorium.util.Json;
import scriptorium.util.Texts;
import scriptorium.util.Times;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;

/**
 * Every saved version of a story's file is kept (versions/&lt;path&gt;/&lt;time&gt;-&lt;fingerprint&gt;-&lt;parents&gt;.json, newest 30), the one
 * in use too, and its name says which versions it was built on. The same rules as the Mac app's and the web version's.
 */
final class VersionLog {
    private final StorageRules rules;
    private final VersionDao versions;

    VersionLog(StorageRules rules, VersionDao versions) {
        this.rules = rules;
        this.versions = versions;
    }

    /** A logged version: its file name, the fingerprint of what it holds, and what it was built on. */
    record Logged(String name, String fp, List<String> parents) {}

    /** The versions a file says it was built on: its _parent and the lost saves it merged in (_merged); five at most. */
    List<String> parentsOf(byte[] data) {
        List<String> out = new ArrayList<>();
        Map<String, Object> o = Json.object(Texts.utf8(data));
        if (o == null) return out;
        Object p = o.get(SaveMarks.PARENT);
        if (p instanceof String && rules.fingerprint.matcher((String) p).matches()) out.add((String) p);
        List<Object> merged = Json.list(o.get(SaveMarks.MERGED));
        if (merged != null) {
            for (Object x : merged) {
                if (x instanceof String && rules.fingerprint.matcher((String) x).matches() && !out.contains(x)) out.add((String) x);
            }
        }
        return out.size() > 5 ? new ArrayList<>(out.subList(0, 5)) : out;
    }

    /** The kept versions of one file that say what they were built on. */
    List<Logged> logged(Path story, String rel) {
        List<Logged> out = new ArrayList<>();
        for (String n : versions.names(story, rel)) {
            Matcher m = rules.loggedVersion.matcher(n);
            if (m.matches()) out.add(new Logged(n, m.group(2), m.group(3).equals("0") ? List.of() : Arrays.asList(m.group(3).split("\\+"))));
        }
        return out;
    }

    void log(Path story, String rel, byte[] data, String fp, List<String> parents) throws IOException {
        List<String> ps = parents.size() > 5 ? parents.subList(0, 5) : parents;
        String name = Times.utcTimeName() + "-" + fp + "-" + (ps.isEmpty() ? "0" : String.join("+", ps)) + ".json";
        versions.add(story, rel, name, data);
    }

    /** Before a file is replaced or removed: the version on disk is kept if it never was (written before every version was kept, or by hand). */
    String keepUnlogged(Path story, String rel, byte[] data) throws IOException {
        if (data == null) data = versions.current(story, rel);
        if (data == null) return null;
        String fp = Fingerprints.of(data);
        for (Logged e : logged(story, rel)) if (e.fp().equals(fp)) return fp;
        log(story, rel, data, fp, parentsOf(data));
        return fp;
    }
}
