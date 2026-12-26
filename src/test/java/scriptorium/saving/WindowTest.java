package scriptorium.saving;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static scriptorium.restore.RestoreKit.filesOf;
import static scriptorium.saving.Tab.changed;
import static scriptorium.saving.Tab.load;
import static scriptorium.saving.Tab.plain;
import static scriptorium.saving.Tab.told;
import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.pt;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: window. What an open window asks the server for: saving a page's draft when the page merges by itself
 * (merge: false), and (WindowTest2) the addresses of the files, the people, the lost saves, the backups and the stories screen.
 */
public final class WindowTest {
    private WindowTest() {}

    static final String CHAPTERS = "index/chapters.json";

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        try {
            for (String name : List.of("one", "two", "four")) writeLayout4(lib.resolve(name), story(Character.toUpperCase(name.charAt(0)) + name.substring(1)));
            writeJson(lib.resolve("three").resolve("data.json"), story("Three"));
            TestServer s = TestServer.start(lib);
            telling(c, s, lib);
            scenes(c, s, lib);
            WindowTest2.openedBefore(c, s, lib);
            WindowTest2.addresses(c, s, lib);
            s.stop();
            TestServer plainly = TestServer.start(lib, Map.of("SCRIPTORIUM_CHECKS", ""));
            c.check("a server not started for the checks has no single steps of a save", plainly.post("/api/test/call/one", map("op", "checks")).status() == 404);
            plainly.stop();
        } finally {
            AppFolder.delete(lib);
        }
    }

    /** The stamps the server gives these files of a story. */
    static Map<String, Object> stamps(TestServer s, String folder, String... paths) throws java.io.IOException {
        return asMap(s.post("/api/stories/" + folder + "/stamps", map("paths", new ArrayList<Object>(List.of(paths)))).obj().get("stamps"));
    }

    /** merge: false: someone else's changes are told, never merged by the server. */
    private static void telling(Checks c, TestServer s, Path lib) throws Exception {
        Path one = lib.resolve("one");
        Tab t = new Tab(s, "one"), o = new Tab(s, "one", "Priya");
        Map<String, Object> base = plain(load(one.resolve(CHAPTERS)));
        Map<String, Object> mine = Py.copy(base);
        asMap(asList(mine.get("moments")).get(0)).put("title", "Mine");
        o.thing("PUT", "chapters/m2", "title", "By Priya");
        o.save();
        t.step("step", map("files", map(CHAPTERS, PyJson.dumps(mine)), "bases", map(CHAPTERS, PyJson.dumps(base))));
        Map<String, String> before = filesOf(one);
        Map<String, Object> r = t.save("merge", false);
        Map<String, Object> told = asMap(r.get("conflicts")), file = asMap(told.get(CHAPTERS));
        c.check("a page that merges by itself is told what someone else changed, even what could be merged, and nothing is written",
                Boolean.FALSE.equals(r.get("ok")) && new ArrayList<>(told.keySet()).equals(List.of(CHAPTERS)) && changed(before, one).isEmpty(), r);
        Map<String, Object> now = plain(asMap(file.get("text") instanceof String x ? scriptorium.util.Json.object(x) : null));
        c.check("it is told the file's words, stamp and fingerprint",
                "By Priya".equals(Py.get(asList(now.get("moments")).size() > 1 ? asList(now.get("moments")).get(1) : null, "title", null))
                        && java.util.Objects.equals(file.get("stamp"), stamps(s, "one", CHAPTERS).get(CHAPTERS)) && file.get("fp") instanceof String fp && fp.length() == 16, file);
        Map<String, Object> both = Py.copy(now);
        if (!asList(both.get("moments")).isEmpty()) asMap(asList(both.get("moments")).get(0)).put("title", "Mine");
        t.step("all", map("steps", List.of(map(CHAPTERS, PyJson.dumps(other(now))), map(CHAPTERS, PyJson.dumps(other(both)))), "now", 1L, "bases", map(CHAPTERS, PyJson.dumps(other(now)))));
        r = t.save("merge", false);
        List<Object> titles = new ArrayList<>();
        for (Object ch : asList(told(s, "/one/chapters").get("chapters"))) titles.add(asMap(ch).get("title"));
        c.check("once merged it is saved, whatever order the page writes the fields in",
                Boolean.TRUE.equals(r.get("ok")) && titles.size() >= 2 && titles.subList(0, 2).equals(List.of("Mine", "By Priya")), titles);
    }

    /** Python's `x in v` for a list or an object. */
    static boolean has(Object v, String x) { return v instanceof Map<?, ?> m ? m.containsKey(x) : asList(v).contains(x); }

    /** The same file, its fields in another order (and those of each thing in its lists). */
    private static Map<String, Object> other(Map<String, Object> o) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (String k : reversed(o.keySet())) {
            Object v = o.get(k);
            if (v instanceof List<?> l) {
                List<Object> items = new ArrayList<>();
                for (Object x : l) items.add(reversedMap(asMap(x)));
                v = items;
            }
            out.put(k, v);
        }
        return out;
    }

    private static Map<String, Object> reversedMap(Map<String, Object> m) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (String k : reversed(m.keySet())) out.put(k, m.get(k));
        return out;
    }

    private static List<String> reversed(Set<String> keys) {
        List<String> l = new ArrayList<>(keys);
        Collections.reverse(l);
        return l;
    }

    private static void scenes(Checks c, TestServer s, Path lib) throws Exception {
        Path two = lib.resolve("two");
        String entry = "entries/" + detailFile("episode:m2"), body = "bodies/" + detailFile("episode:m2");
        Tab t = new Tab(s, "two"), o = new Tab(s, "two", "Priya");
        Map<String, Object> was = plain(load(two.resolve(body)));
        Map<String, Object> knows = stamps(s, "two", entry, body);
        String added = String.valueOf(o.thing("POST", "scenes/m2", "title", "Hers", "text", "Priya wrote this scene.").get("id"));
        o.save();
        Map<String, Object> mine = Py.copy(was);
        asMap(mine.get("text")).put("premise", List.of(map("id", "pmine1", "t", "Mine")));
        t.step("step", map("files", map(body, PyJson.dumps(mine)), "bases", map(body, PyJson.dumps(was))));
        Map<String, Object> r = t.save("merge", false);
        Map<String, Object> conflicts = asMap(r.get("conflicts"));
        List<String> names = new ArrayList<>(conflicts.keySet());
        Collections.sort(names);
        c.check("with a chapter's text comes the list of its scenes, so a new scene's words are never dropped",
                names.equals(List.of(body, entry)) && String.valueOf(asMap(conflicts.get(entry)).get("text")).contains(added), names);
        r = t.save();
        Map<String, Object> b = load(two.resolve(body));
        c.check("(merged by the server, both are kept)",
                Py.truthy(r.get("ok")) && "Mine".equals(pt(asMap(b.get("text")).get("premise"))) && PyJson.dumps(b.get("scenes")).contains("Priya wrote"), r);
        // a file the page read after someone changed it: it writes it anyway ("force"), but only once it has seen what is there
        Tab a = new Tab(s, "two");
        Map<String, Object> now = stamps(s, "two", entry, body);
        a.thing("PUT", "chapters/m1", "title", "Something else");
        r = a.save("merge", false, "force", map(entry, knows.get(entry)));
        c.check("a file the page knows to be older than the one on disk is told too", new ArrayList<>(asMap(r.get("conflicts")).keySet()).equals(List.of(entry)), r);
        r = a.save("merge", false, "force", map(entry, now.get(entry)));
        c.check("and is written once it knows it, changed or not", Boolean.TRUE.equals(r.get("ok")) && has(r.get("files"), entry), r);
    }
}
