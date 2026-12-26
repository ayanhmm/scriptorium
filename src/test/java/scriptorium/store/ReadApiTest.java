package scriptorium.store;

import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout2;
import static testsupport.StoryFixtures.writeLayout3;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: read_api. Reading a story thing by thing, GET /api/stories/… . The same story kept in every layout must be told the
 * same way; what is damaged, missing or behind a shortcut is said so; and reading changes nothing on disk. (That the answers are
 * what the page itself works out: scripts/api_read1.js.) The second half is ReadApiTest2.
 */
public final class ReadApiTest {
    private ReadApiTest() {}

    static final String LONG = "नमकीन रास्ते की लालटेन वाली लड़की और उसका भाई";   // (its file's name is too long once encoded: named by its small hash)
    static final String TEXT = "One two\nthree ⟦b⟧four⟦/b⟧ [five six](#n:n1)\n⟦dn⟧Mira⟦/dn⟧seven";
    static final List<String> STORY_ITEMS = List.of("data.json", "index", "chart", "entries", "bodies", "snaps", "details");

    /** What one address answered: its code, and its JSON (null when it isn't JSON). */
    record Told(int status, Object body) {
        Map<String, Object> obj() { return asMap(body); }
    }

    static Told ask(TestServer s, String path) throws IOException { return ask(s, path, null, true); }

    static Told ask(TestServer s, String path, Map<String, String> headers, boolean cookie) throws IOException {
        Answer a = s.req("GET", "/api/stories" + path, null, headers, cookie, null);
        return new Told(a.status(), a.header("content-type").contains("json") ? a.json() : null);
    }

    static void rich(Map<String, Object> d) {
        asMap(d.get("meta")).put("title", "Told whole");
        List<Object> ents = asList(d.get("entities"));
        ents.add(map("id", LONG, "name", LONG, "group", "crew", "role", ""));
        ents.add(map("id", "A/B 50% #?", "name", "A/B 50% #?", "group", "crew", "role", ""));
        asMap(d.get("details")).put("char:A/B 50% #?", map("text", map("premise", "Slashes"), "notes", Py.list(), "images", Py.list(), "scenes", map(), "appears", Py.list()));
        Map<String, Object> sc = asMap(asList(asMap(asMap(asMap(d.get("details")).get("episode:m1")).get("scenes")).get("plot")).get(0));
        sc.put("text", TEXT);
        sc.put("snaps", Py.list(map("id", "q1", "name", "Before", "at", "2026-11-01T10:00:00", "title", "Old", "text", "Older words")));
        d.put("maps", Py.list(map("id", "mp1", "name", "The coast", "w", 1600L, "h", 1000L, "shapes", Py.list(), "pins", Py.list())));
    }

    /** json.dumps(x, sort_keys=True): the order the positions are compared in. */
    static String order(Object x) { return PyJson.dumps(sorted(x)); }

    private static Object sorted(Object x) {
        if (x instanceof Map<?, ?> m) {
            Map<String, Object> out = new TreeMap<>();
            m.forEach((k, v) -> out.put(String.valueOf(k), sorted(v)));
            return out;
        }
        if (x instanceof List<?> l) {
            List<Object> out = new ArrayList<>();
            for (Object v : l) out.add(sorted(v));
            return out;
        }
        return x;
    }

    static List<Object> sortedBy(Object list) {
        List<Object> out = new ArrayList<>(asList(list));
        out.sort(Comparator.comparing(ReadApiTest::order));
        return out;
    }

    /** Every story file of a story folder (data.json and the piece folders), {path: bytes}: what a restore may change. */
    static Map<String, String> filesOf(Path folder) throws IOException {
        Map<String, String> out = new TreeMap<>();
        for (String top : STORY_ITEMS) {
            Path p = folder.resolve(top);
            if (Files.isRegularFile(p)) out.put(top, new String(Files.readAllBytes(p), StandardCharsets.ISO_8859_1));
            for (Path f : AppFolder.files(p)) out.put(AppFolder.inside(folder, f), new String(Files.readAllBytes(f), StandardCharsets.ISO_8859_1));
        }
        return out;
    }

    static Object at(Object o, Object... path) {
        for (Object k : path) o = k instanceof Integer i ? (asList(o).size() > i ? asList(o).get(i) : null) : asMap(o).get((String) k);
        return o;
    }

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        Map<String, Object> d = story(null, ReadApiTest::rich);
        writeJson(lib.resolve("one/data.json"), d);
        writeLayout2(lib.resolve("two"), d);
        writeLayout3(lib.resolve("three"), d);
        writeLayout4(lib.resolve("four"), d);
        writeJson(lib.resolve("four/bodies/char--x.d2f6a1b000000000.json"), map("key", "char:Nobody", "text", map("premise", "not in the story")));
        Path entry = lib.resolve("four/entries").resolve(detailFile("episode:m1"));   // (as the page counts them: the fixture's own counting is simpler)
        Map<String, Object> m1 = asMap(Kit.load(entry, null));
        for (Object x : asList(at(m1, "scenes", "plot"))) {   // no counts, as in a story an agent wrote: they are counted when asked for
            asMap(x).remove("words");
            asMap(x).remove("preview");
        }
        writeJson(entry, m1);
        writeJson(lib.resolve("old/data.json"), map("version", 2L, "moments", Py.list()));
        TestServer s = TestServer.start(lib);
        try {
            List<String> folders = List.of("one", "two", "three", "four");
            Map<String, Map<String, String>> before = new LinkedHashMap<>();
            for (String f : folders) before.put(f, filesOf(lib.resolve(f)));
            List<String> everything = new ArrayList<>(List.of("", "/chapters", "/scenes", "/characters", "/belongings", "/locations", "/positions", "/connections", "/storylines", "/maps", "/settings"));
            for (Object m : asList(d.get("moments"))) everything.add("/chapters/" + asMap(m).get("id"));
            for (Map.Entry<String, Object> e : asMap(d.get("details")).entrySet()) {
                for (Object x : asList(Py.get(Py.truthy(asMap(e.getValue()).get("scenes")) ? asMap(e.getValue()).get("scenes") : null, "plot", List.of()))) {
                    everything.add("/scenes/" + e.getKey().split(":")[1] + "/" + asMap(x).get("id"));
                }
            }
            for (Object e : asList(d.get("entities"))) everything.add("/characters/" + TestServer.quote(String.valueOf(asMap(e).get("id"))));
            for (Object w : asList(d.get("weapons"))) everything.add("/belongings/" + TestServer.quote(String.valueOf(asMap(w).get("id"))));
            for (Object p : asList(d.get("places"))) everything.add("/locations/" + asMap(p).get("id"));
            Map<String, Map<String, Told>> told = new LinkedHashMap<>();
            for (String f : folders) {
                Map<String, Told> one = new LinkedHashMap<>();
                for (String p : everything) one.put(p, ask(s, "/" + f + p));
                told.put(f, one);
            }
            for (Map<String, Told> one : told.values()) {   // (kept in pieces, positions are in a file per chapter: their order between chapters is not the one file's)
                Map<String, Object> pos = one.get("/positions").obj();
                for (String k : List.of("characters", "belongings")) pos.put(k, sortedBy(pos.get(k)));
            }
            c.check("every address of a story answers", told.values().stream().allMatch(one -> one.values().stream().allMatch(t -> t.status() == 200)));
            for (String[] fw : new String[][] {{"two", "layout 2"}, {"three", "layout 3"}, {"four", "pieces"}}) {
                c.check("a story kept as " + fw[1] + " is told as the same story in one file is", told.get(fw[0]).equals(told.get("one")));
            }
            Map<String, Object> t = new LinkedHashMap<>();
            told.get("four").forEach((p, r) -> t.put(p, r.body()));
            Map<String, Object> overview = new LinkedHashMap<>();
            for (String k : List.of("title", "chapters", "characters", "belongings", "locations", "maps")) overview.put(k, at(t, "", k));
            c.check("the overview counts everything", overview.equals(map("title", "Told whole", "chapters", 8L, "characters", 10L, "belongings", 2L, "locations", 8L, "maps", 1L)));
            c.check("the lists hold what the story's do, in its order", d.get("entities").equals(at(t, "/characters", "items")) && d.get("weapons").equals(at(t, "/belongings", "items"))
                    && d.get("places").equals(at(t, "/locations", "items")) && d.get("plotlines").equals(at(t, "/storylines", "storylines")));
            Set<Object> kinds = new HashSet<>();
            for (Object g : asList(at(t, "/characters", "groups"))) kinds.add(asMap(g).get("kind"));
            c.check("groups come with the things they are for", kinds.equals(Set.of("char")));
            List<Object> numbered = new ArrayList<>(), wanted = new ArrayList<>();
            for (Object ch : asList(at(t, "/chapters", "chapters"))) numbered.add(Py.list(asMap(ch).get("id"), asMap(ch).get("number")));
            List<Object> moments = asList(d.get("moments"));
            for (int i = 0; i < moments.size(); i++) wanted.add(Py.list(asMap(moments.get(i)).get("id"), (long) i + 1));
            c.check("chapters come in reading order, numbered, with their arcs", numbered.equals(wanted) && d.get("arcs").equals(at(t, "/chapters", "arcs")));
            c.check("positions and connections are the story's", map("characters", sortedBy(d.get("keys")), "belongings", sortedBy(d.get("wkeys"))).equals(t.get("/positions"))
                    && map("callbacks", d.get("links"), "relationships", d.get("relations"), "places", d.get("relpos")).equals(t.get("/connections")));
            Map<String, Object> first = asMap(at(t, "/scenes", "scenes", 0));
            c.check("a scene in the list has its words and preview, not its text", Long.valueOf(9).equals(first.get("words"))
                    && String.valueOf(first.get("preview")).startsWith("One two  ·  three four five six  ·  Mira :: seven") && !first.containsKey("text") && !first.containsKey("snaps"));
            Map<String, Object> one = asMap(t.get("/scenes/m1/s1"));
            c.check("one scene has its whole text and its snapshots", TEXT.equals(one.get("text")) && "Older words".equals(at(one, "snaps", 0, "text")) && "m1".equals(one.get("chapter")));
            List<Object> inM1 = new ArrayList<>();
            for (Object k : asList(d.get("keys"))) if ("m1".equals(asMap(k).get("m"))) inM1.add(k);
            c.check("a chapter has what is written on it and who is where in it", TEXT.equals(at(t, "/chapters/m1", "details", "scenes", "plot", 0, "text"))
                    && at(d, "details", "episode:m1", "notes").equals(at(t, "/chapters/m1", "details", "notes")) && inM1.equals(at(t, "/chapters/m1", "positions")));
            c.check("a name with a slash, a percent sign and a # is found", map("premise", "Slashes").equals(at(t, "/characters/" + TestServer.quote("A/B 50% #?"), "details", "text")));
            Map<String, Map<String, String>> after = new LinkedHashMap<>();
            for (String f : folders) after.put(f, filesOf(lib.resolve(f)));
            c.check("reading changes nothing on disk", before.equals(after));
            Set<Object> listed = new HashSet<>();
            for (Object x : asList(ask(s, "").obj().get("stories"))) listed.add(asMap(x).get("folder"));
            c.check("the list of stories is the stories screen's", listed.containsAll(folders));
            ReadApiTest2.run(c, s, lib, d, t);
        } finally {
            s.stop();
            AppFolder.delete(lib);
        }
    }
}
