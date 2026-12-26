package scriptorium.saving;

import scriptorium.restore.RestoreKit;
import testsupport.Answer;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

import static testsupport.Py.asMap;
import static testsupport.Py.map;

/** One browser tab's draft (Tab in drafts_checks.py), and the small helpers the window checks share with the drafts checks. */
final class Tab {
    private final TestServer s;
    private final String at, by;
    final String id;

    Tab(TestServer s, String folder) throws IOException { this(s, folder, "Tester"); }

    Tab(TestServer s, String folder, String by) throws IOException {
        this.s = s;
        this.at = "/api/stories/" + folder + "/drafts";
        this.by = by;
        this.id = String.valueOf(s.post(at, map("by", by)).obj().get("id"));
    }

    Answer step(String what, Map<String, Object> k) throws IOException { return s.post(at + "/" + id + "/" + what, k); }

    Map<String, Object> thing(String method, String path, Object... kv) throws IOException {
        return s.req(method, at + "/" + id + "/" + path, map(kv), Map.of("X-TL", "1")).obj();
    }

    /** A save of the draft, with more fields (merge, force, fresh) when given. */
    Map<String, Object> save(Object... kv) throws IOException {
        Map<String, Object> k = map("by", by);
        k.putAll(map(kv));
        return step("save", k).obj();
    }

    /** A JSON file as it is on disk. */
    static Map<String, Object> load(Path p) { return asMap(testsupport.Kit.load(p, null)); }

    /** What the server answers at /api/stories + path, as an object. */
    static Map<String, Object> told(TestServer s, String path) throws IOException { return s.get("/api/stories" + path).obj(); }

    /** The story files that changed since before (not the hidden ones, the history, backups or the card). */
    static Set<String> changed(Map<String, String> before, Path folder) throws IOException {
        Map<String, String> now = RestoreKit.filesOf(folder);
        Set<String> all = new HashSet<>(before.keySet());
        all.addAll(now.keySet());
        Set<String> out = new HashSet<>();
        for (String p : all) {
            boolean skip = p.startsWith(".") || p.startsWith("history/") || p.startsWith("backups/") || p.startsWith("versions/") || p.equals("card.json");
            if (!skip && !java.util.Objects.equals(before.get(p), now.get(p))) out.add(p);
        }
        return out;
    }

    /** A file as a page has it: without who saved it and when. */
    static Map<String, Object> plain(Map<String, Object> o) {
        Map<String, Object> out = new LinkedHashMap<>();
        o.forEach((k, v) -> { if (!k.startsWith("_")) out.put(k, v); });
        return out;
    }
}
