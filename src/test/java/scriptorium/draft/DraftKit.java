package scriptorium.draft;

import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Kit;
import testsupport.Py;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.pt;

/** What the drafts checks share: a story's files, what the server tells, and the Python ways of comparing its answers. */
final class DraftKit {
    private DraftKit() {}

    /** What a restore (and a save) may change: data.json and the piece folders. */
    static final List<String> STORY_ITEMS = List.of("data.json", "index", "chart", "entries", "bodies", "snaps", "details");

    /** Every story file of a story folder, {path: its bytes (as Latin-1 text, so equal files are equal strings)}. */
    static Map<String, String> filesOf(Path folder) throws IOException {
        Map<String, String> out = new LinkedHashMap<>();
        for (String top : STORY_ITEMS) {
            Path p = folder.resolve(top);
            if (Files.isRegularFile(p)) out.put(top, bytes(p));
            for (Path f : AppFolder.files(p)) out.put(AppFolder.inside(folder, f), bytes(f));
        }
        return out;
    }

    private static String bytes(Path p) throws IOException { return new String(Files.readAllBytes(p), StandardCharsets.ISO_8859_1); }

    /** A file of filesOf as the text it is. */
    static String text(String bytes) { return new String(bytes.getBytes(StandardCharsets.ISO_8859_1), StandardCharsets.UTF_8); }

    /** The story files that differ from before (not hidden ones, history, backups, versions or card.json). */
    static Set<String> changed(Map<String, String> before, Path folder) throws IOException {
        Map<String, String> now = filesOf(folder);
        Set<String> all = new LinkedHashSet<>(before.keySet());
        all.addAll(now.keySet());
        Set<String> out = new LinkedHashSet<>();
        for (String p : all) {
            boolean other = p.startsWith(".") || p.startsWith("history/") || p.startsWith("backups/") || p.startsWith("versions/") || p.equals("card.json");
            if (!other && !java.util.Objects.equals(before.get(p), now.get(p))) out.add(p);
        }
        return out;
    }

    static Object load(Path p) { return Kit.load(p, null); }

    /** The text of one scene, as its chapter's body file has it. */
    static String textOf(Path folder, String chapter, String scene) {
        return pt(at(load(folder.resolve("bodies").resolve(detailFile("episode:" + chapter))), "scenes", "plot", scene));
    }

    /** What the server tells at /api/stories + path. */
    static Object told(TestServer s, String path) throws IOException { return s.get("/api/stories" + path).json(); }

    /** JSON text read, or null. */
    static Object parse(Object text) {
        try {
            return text instanceof String t ? Json.parse(t) : null;
        } catch (Json.Bad e) {
            return null;
        }
    }

    /** v[k1][k2]…: a String a map's key, an Integer a list's place; null where there is nothing. */
    static Object at(Object v, Object... path) {
        for (Object k : path) {
            if (k instanceof Integer i) {
                List<Object> l = Py.asList(v);
                v = i >= 0 && i < l.size() ? l.get(i) : null;
            } else {
                v = Py.asMap(v).get((String) k);
            }
        }
        return v;
    }

    static String str(Object v, Object... path) { return Json.str(at(v, path)); }

    /** A whole number of JSON is n. */
    static boolean is(Object v, long n) { return v instanceof Long l && l == n; }

    static boolean isTrue(Object v) { return Boolean.TRUE.equals(v); }

    static boolean isFalse(Object v) { return Boolean.FALSE.equals(v); }

    /** An empty JSON object (Python's == {}). */
    static boolean emptyMap(Object v) { return v instanceof Map<?, ?> m && m.isEmpty(); }

    /** Python's set(v): a map's keys, or a list's items. */
    static Set<Object> set(Object v) {
        if (v instanceof Map<?, ?> m) return new LinkedHashSet<>(m.keySet());
        return new LinkedHashSet<>(Py.asList(v));
    }

    /** Python's x in v, for a map (its keys), a list or a string. */
    static boolean in(Object x, Object v) {
        if (v instanceof Map<?, ?> m) return m.containsKey(x);
        if (v instanceof String s) return s.contains(String.valueOf(x));
        return Py.asList(v).contains(x);
    }

    /** The ids of a list of things. */
    static List<Object> ids(Object list) {
        List<Object> out = new ArrayList<>();
        for (Object x : Py.asList(list)) out.add(at(x, "id"));
        return out;
    }
}
