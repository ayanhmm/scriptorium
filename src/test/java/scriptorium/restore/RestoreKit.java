package scriptorium.restore;

import testsupport.AppFolder;
import testsupport.Answer;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.StoryFixtures;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static testsupport.Py.asList;
import static testsupport.Py.asMap;

/** What the restore checks share (the helpers of restore_checks.py): a story folder's files, a restore call, the page's restore mark. */
public final class RestoreKit {
    private RestoreKit() {}

    static final List<String> STORY_ITEMS = List.of("data.json", "index", "chart", "entries", "bodies", "snaps", "details");
    private static final Pattern SERVER = Pattern.compile("var SERVER = (\\{.*?\\});");

    /** Every story file of a story folder (data.json and the piece folders), {path: bytes as ISO-8859-1 text}: what a restore may change. */
    public static Map<String, String> filesOf(Path folder) throws IOException {
        Map<String, String> out = new LinkedHashMap<>();
        for (String top : STORY_ITEMS) {
            Path p = folder.resolve(top);
            if (Files.isRegularFile(p)) out.put(top, bytes(p));
            for (Path f : AppFolder.files(p)) out.put(AppFolder.inside(folder, f), bytes(f));
        }
        return out;
    }

    private static String bytes(Path p) throws IOException { return new String(Files.readAllBytes(p), StandardCharsets.ISO_8859_1); }

    /** The fixture story with its first n chapters. */
    public static Map<String, Object> chapters(String title, int n) {
        return StoryFixtures.story(title, d -> d.put("moments", new ArrayList<>(asList(d.get("moments")).subList(0, n))));
    }

    /** One call of the save steps (/api/test/call/): its answer as an object. */
    public static Map<String, Object> op(TestServer s, String folder, Map<String, Object> m) throws IOException {
        return s.post("/api/test/call/" + folder, m).obj();
    }

    /** The restore mark the story page is given (SERVER.restored), as a window that opens it now gets it. */
    public static Object pageMark(TestServer s, String folder) throws IOException {
        Matcher m = SERVER.matcher(s.get("/story/" + folder + "/chart").text());
        return m.find() ? Py.get(scriptorium.util.Json.object(m.group(1)), "restored", null) : null;
    }

    /** One save as the page makes it: begin, write each file, end. Answers begin's answer. */
    static Map<String, Object> save(TestServer s, String folder, Path path, Map<String, Object> files) throws IOException {
        Map<String, Object> bases = new LinkedHashMap<>();
        for (String rel : files.keySet()) bases.put(rel, StoryFixtures.diskStamp(path, rel));
        Map<String, Object> b = op(s, folder, Py.map("op", "begin", "paths", new ArrayList<Object>(files.keySet()), "bases", bases, "writer", "Tester", "restored", pageMark(s, folder)));
        if (!Py.truthy(b.get("ok"))) return b;
        for (Map.Entry<String, Object> e : files.entrySet()) {
            op(s, folder, Py.map("op", "write", "path", e.getKey(), "text", PyJson.dumps(e.getValue()), "lock", b.get("lock"), "base", bases.get(e.getKey())));
        }
        op(s, folder, Py.map("op", "end", "lock", b.get("lock")));
        return b;
    }

    /** The backups the story lists, {name: backup} newest first; null when the answer has no list. */
    public static Map<String, Map<String, Object>> listed(TestServer s, String folder) throws IOException {
        Answer a = s.get("/api/stories/" + folder + "/backups");
        Map<String, Object> r = a.obj();
        if (!r.containsKey("backups")) return null;
        Map<String, Map<String, Object>> out = new LinkedHashMap<>();
        for (Object b : asList(r.get("backups"))) out.put(String.valueOf(asMap(b).get("name")), asMap(b));
        return out;
    }

    /** The names in a folder. */
    public static List<String> names(Path dir) throws IOException {
        List<String> out = new ArrayList<>();
        try (var s = Files.list(dir)) {
            s.forEach(p -> out.add(p.getFileName().toString()));
        }
        return out;
    }
}
