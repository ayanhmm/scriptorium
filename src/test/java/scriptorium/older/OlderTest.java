package scriptorium.older;

import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.Sweep;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test groups: mac_web, maps and dec24. Fixes ported from the Mac app and website review (mac_web: MacWebChecks), the maps
 * add-on, and the review of 2026-12-24.
 */
public final class OlderTest {
    private OlderTest() {}

    public static void macWeb(Checks c) throws Exception { MacWebChecks.run(c); }

    /** maps: a story's maps are one more of its small files, index/maps.json, saved, sent to the page and kept like the others. */
    public static void maps(Checks c) throws Exception {
        Path lib = AppFolder.scratch(), adds = AppFolder.scratch(), outside = AppFolder.scratch();
        try {
            writeLayout4(lib.resolve("tale"), story());
            Map<String, Object> world = map("id", "m1", "name", "World", "w", 1600L, "h", 1000L, "shapes", Py.list(map("id", "s1", "l", "land", "k", "rect", "x", 0L, "y", 0L, "w", 10L, "h", 10L,
                    "fill", "#a8c98a", "stroke", "#333333", "sw", 0L)));
            Map<String, Object> m = map("maps", Py.list(world));
            TestServer s = TestServer.start(lib);
            try {
                Map<String, Object> b = call(s, map("op", "begin", "paths", Py.list("index/maps.json"), "bases", map("index/maps.json", null), "writer", "A"));
                Map<String, Object> w = call(s, map("op", "write", "path", "index/maps.json", "text", PyJson.dumps(m), "lock", b.get("lock")));
                Map<String, Object> bad = call(s, map("op", "write", "path", "index/atlas.json", "text", PyJson.dumps(m), "lock", b.get("lock")));
                call(s, map("op", "end", "lock", b.get("lock")));
                Object saved = Py.get(asList(Py.get(loadJson(lib.resolve("tale/index/maps.json")), "maps", Py.list(map()))).get(0), "name", null);
                c.check("a story's maps are saved as index/maps.json, one of its own files", Boolean.TRUE.equals(b.get("ok")) && Boolean.TRUE.equals(w.get("ok")) && "World".equals(saved));
                c.check("a file in index/ that is not one of the story's is still refused", Boolean.FALSE.equals(bad.get("ok")) && !Files.exists(lib.resolve("tale/index/atlas.json")));
                String page = s.get("/story/tale/chart").text();
                c.check("the page is sent the maps with the rest of the story", page.contains("\\\"index/maps.json\\\"") || page.contains("\"index/maps.json\""));
                Map<String, Object> w2 = call(s, map("op", "begin", "paths", Py.list("index/maps.json"), "bases", map("index/maps.json", w.get("stamp")), "writer", "A"));
                world.put("name", "World, redrawn");
                Map<String, Object> w3 = call(s, map("op", "write", "path", "index/maps.json", "text", PyJson.dumps(m), "lock", w2.get("lock")));
                call(s, map("op", "end", "lock", w2.get("lock")));
                List<Object> hist = s.versions("tale", "index/maps.json");
                c.check("its earlier versions are kept for History, like every file's", Boolean.TRUE.equals(w3.get("ok")) && hist.size() >= 2);
            } finally {
                s.stop();
            }
            // the symbol packs: read from the add-on's own user-map-symbols/ folder, only with the secret, never through a shortcut
            Path features = Kit.HOME.resolve("user-additional-features");
            try (Stream<Path> all = Files.list(features)) {
                for (Path n : all.toList()) if (Files.isRegularFile(n.resolve("addon.json"))) AppFolder.copy(n, adds.resolve(n.getFileName().toString()));
            }
            writeJson(outside.resolve("secret.json"), map("name", "OUTSIDE PACK", "categories", Py.list()));
            Path symbols = adds.resolve("maps/user-map-symbols");
            Files.createDirectories(symbols);   // (there on this app; made, empty, on code without the add-on, so the checks still run)
            Files.createSymbolicLink(symbols.resolve("linked.json"), outside.resolve("secret.json"));
            Files.writeString(symbols.resolve("notes.txt"), "not a pack", StandardCharsets.UTF_8);
            s = TestServer.start(lib, Map.of("SCRIPTORIUM_ADDONS", adds.toString()));
            try {
                int st = s.get("/api/maps/symbols").status();
                Answer sym = s.get("/api/maps/symbols");
                Map<String, Object> j = st == 200 ? sym.obj() : map();
                List<Object> names = new ArrayList<>();
                for (Object p : asList(j.get("packs"))) names.add(asMap(p).get("file"));
                String told = PyJson.dumps(j);
                c.check("the map desk is sent the symbol packs (one .json file each, as they are)", st == 200 && names.contains("map-symbols.json") && told.contains("Mountain"));
                c.check("a pack that is a shortcut, or a file that is not a pack, is left out and named",
                        !names.contains("linked.json") && !told.contains("OUTSIDE PACK") && new HashSet<>(asList(j.get("skipped"))).containsAll(List.of("linked.json", "notes.txt")));
                c.check("the packs need the secret, like everything but the website", s.getNoCookie("/api/maps/symbols").status() == 401);
            } finally {
                s.stop();
            }
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(adds);
            AppFolder.delete(outside);
        }
    }

    static Map<String, Object> call(TestServer s, Map<String, Object> op) throws IOException { return s.post("/api/test/call/tale", op).obj(); }

    /** dec24: a request too large is answered, options with nothing after them are explained, a rename is nobody's save, names in any language. */
    public static void dec24(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        try {
            writeLayout4(lib.resolve("tale"), story());
            Map<String, Object> d = loadJson(lib.resolve("tale/data.json"));
            d.put("_by", "Priya");
            d.put("_at", "2026-01-02T03:04:05");
            writeJson(lib.resolve("tale/data.json"), d);
            TestServer s = TestServer.start(lib);
            try {
                int st;
                Object ans;
                try {
                    Answer a = s.post("/api/test/call/tale", "x".repeat(31_000_000));
                    st = a.status();
                    ans = a.json() == null ? a.text() : a.json();
                } catch (IOException e) {   // the connection broke before the answer
                    st = 0;
                    ans = map("error", String.valueOf(e));
                }
                c.check("a request larger than 30 MB is answered (Too large), not cut off", st == 413 && ans instanceof Map && "Too large.".equals(asMap(ans).get("error")));
                s.shelf(map("type", "rename", "folder", "tale", "title", "Renamed here"));
                d = loadJson(lib.resolve("tale/data.json"));
                Object at = d.containsKey("_at") ? d.get("_at") : "";
                String atText = at == null ? "None" : String.valueOf(at);
                c.check("a story renamed on the stories screen is not put down as a save by whoever saved it last",
                        "Renamed here".equals(Py.get(d.get("meta"), "title", null)) && !Py.truthy(d.get("_by")) && atText.compareTo("2026-01-02T03:04:05") > 0);
            } finally {
                s.stop();
            }
            List<List<String>> asks = List.of(List.of("--port"), List.of("--port", "abc"), List.of("--port", "70000"), List.of("--data-dir"), List.of("--viewable", "--story"));
            List<String> says = List.of("--port needs", "--port needs a number", "--port needs a number", "--data-dir needs", "--viewable needs");
            for (int i = 0; i < asks.size(); i++) {
                String[] r = errors(asks.get(i), lib);
                c.check(String.join(" ", asks.get(i)) + ": one line that says what is missing, not a Java error", r[0].equals("2") && r[1].contains(says.get(i)) && !r[1].contains("Exception"));
            }
            TestServer t = TestServer.start(lib, Map.of("JAVA_TOOL_OPTIONS", "-Duser.language=tr -Duser.country=TR"));
            try {
                String gif = "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
                Answer got = t.post("/api/image/tale", map("ext", "GIF", "data", gif));
                c.check("a picture named .GIF is taken on a computer set to Turkish too",
                        got.status() == 200 && got.json() instanceof Map && (Py.truthy(got.obj().get("name")) || Py.truthy(got.obj().get("ok"))));
            } finally {
                t.stop();
            }
        } finally {
            AppFolder.delete(lib);
        }
    }

    /** Starts the app with these arguments and waits for it to end: its exit code and what it wrote to its errors (not its output). */
    static String[] errors(List<String> args, Path lib) throws IOException, InterruptedException {
        List<String> cmd = new ArrayList<>(Kit.starter());
        cmd.addAll(args);
        Path said = lib.resolve("errors.txt");
        ProcessBuilder b = new ProcessBuilder(cmd).redirectOutput(ProcessBuilder.Redirect.DISCARD).redirectError(said.toFile());
        b.environment().put("SCRIPTORIUM_DATA_DIR", lib.toString());
        b.environment().put("SCRIPTORIUM_CLASSES", Kit.CLASSES);
        Kit.traced(b.environment());
        Process p = Sweep.keep(b.start());
        if (!p.waitFor(60, TimeUnit.SECONDS)) {
            Kit.end(p);
            throw new IOException("the app did not end within 60 seconds: " + String.join(" ", args));
        }
        String err = Files.readString(said, StandardCharsets.UTF_8);
        Files.delete(said);
        return new String[] {String.valueOf(p.exitValue()), err};
    }
}
