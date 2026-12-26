package scriptorium.store;

import testsupport.Answer;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static scriptorium.store.ReadApiTest.Told;
import static scriptorium.store.ReadApiTest.ask;
import static scriptorium.store.ReadApiTest.at;
import static scriptorium.store.ReadApiTest.filesOf;
import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.Py.truthy;
import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/** Test group: read_api, its second half: what is not there or not allowed, a story written by hand, damage, history, backups and shortcuts. */
final class ReadApiTest2 {
    private ReadApiTest2() {}

    static void run(Checks c, TestServer s, Path lib, Map<String, Object> d, Map<String, Object> t) throws Exception {
        boolean missing = true;
        for (String p : List.of("/nobody", "/four/chapters/m99", "/four/characters/Nobody", "/four/scenes/m1/s99", "/four/scenes/m1", "/four/tigers", "/four/maps/mp1", "/%2e%2e", "/..%2ffour")) {
            missing &= ask(s, p).status() == 404 && truthy(ask(s, p).obj().get("error"));
        }
        c.check("what is not there is a 404, said in JSON", missing);
        Answer a = s.getNoCookie("/api/stories/four");
        c.check("without the secret: 401, in JSON", a.status() == 401 && a.obj().containsKey("error"));
        c.check("not for another website's page", s.get("/api/stories/four", Map.of("Origin", "http://example.com")).status() == 403);
        c.check("not changed by a POST", s.post("/api/stories/four/chapters", map()).status() == 404);
        Told r = ask(s, "/old");
        c.check("a story from an older version says so", r.status() == 500 && String.valueOf(r.obj().get("error")).contains("older version"));

        // written by hand, or by an agent: told as the page shows it once open, with what every story has filled in
        Map<String, Object> bare = map("data.json", map("version", 4L, "meta", map("layout", 4L, "title", "By hand")),
                "index/chapters.json", map("moments", Py.list(map("id", "m1", "title", "Episode 1"), map("id", "m2"))),
                "index/cast.json", map("entities", Py.list(map("id", "Mira", "group", "nowhere"))),
                "entries/episode--m1.json", map("key", "episode:m1", "scenes", map("plot", Py.list(map("id", "s1", "title", "First"), map("id", "s2", "title", "Second")))),
                "bodies/episode--m1.json", map("key", "episode:m1", "scenes", map("plot", map("s1", "One two three", "s2", Py.list(map("id", "a", "t", "Four"))))));
        for (Map.Entry<String, Object> e : bare.entrySet()) writeJson(lib.resolve("bare").resolve(e.getKey()), e.getValue());
        Map<String, String> kept = filesOf(lib.resolve("bare"));
        Map<String, Object> b = new LinkedHashMap<>();
        for (String p : List.of("", "/chapters", "/scenes", "/characters", "/locations", "/settings")) b.put(p, ask(s, "/bare" + p).body());
        List<Object> columns = new ArrayList<>(), places = new ArrayList<>(), scenes = new ArrayList<>(), titles = new ArrayList<>();
        for (Object x : asList(at(b, "/settings", "columns", "char"))) columns.add(asMap(x).get("id"));
        for (Object x : asList(at(b, "/locations", "items"))) places.add(asMap(x).get("name"));
        for (Object x : asList(at(b, "/scenes", "scenes"))) scenes.add(Py.list(asMap(x).get("t"), asMap(x).get("words")));
        for (Object x : asList(at(b, "/chapters", "chapters"))) titles.add(asMap(x).get("title"));
        c.check("a story written by hand has the usual groups, columns and locations", "main".equals(at(b, "/characters", "items", 0, "group"))
                && columns.subList(0, Math.min(2, columns.size())).equals(List.of("premise", "aliases")) && places.equals(List.of("Not born", "Dead")));
        c.check("… its scenes a time in the story, in reading order, and their words counted", scenes.equals(List.of(List.of(1L, 3L), List.of(2L, 1L))) && Long.valueOf(4).equals(at(b, "", "words")));
        c.check("… its chapters today's name", titles.equals(List.of("Chapter 1", "")));
        c.check("… and it is still as it was on disk", kept.equals(filesOf(lib.resolve("bare"))));
        writeJson(lib.resolve("bare/chart/m1.json"), map("keys", Py.list(map("e", "Nobody", "m", "m1", "p", "")), "wkeys", Py.list()));
        r = ask(s, "/bare");
        c.check("a story that can't be opened says why", r.status() == 500 && String.valueOf(r.obj().get("error")).contains("a position points at something that does not exist"));
        Files.delete(lib.resolve("bare/chart/m1.json"));
        writeJson(lib.resolve("bare/index/chapters.json"), map("moments", Py.list(map("id", "m1")), "arcs", Py.list()));
        List<Object> many = new ArrayList<>();
        for (int i = 0; i < 61; i++) many.add(map("id", "s" + i, "title", ""));
        writeJson(lib.resolve("bare/entries/episode--m1.json"), map("key", "episode:m1", "scenes", map("plot", many)));
        Map<String, Object> o = ask(s, "/bare").obj();
        c.check("what is past a limit is said to be left out", Long.valueOf(60).equals(o.get("scenes")) && List.of("there are 61 scenes in chapter 1 (at most 60)").equals(o.get("leftOut"))
                && !asMap(t.get("")).containsKey("leftOut"));

        String rel = "bodies/" + detailFile("episode:m1");
        Path body = lib.resolve("four").resolve(rel);
        String keep = Files.readString(body, StandardCharsets.UTF_8);
        Files.writeString(body, Py.head(keep, 40), StandardCharsets.UTF_8);
        r = ask(s, "/four/chapters/m1");
        c.check("a damaged text is said to be damaged, never told as empty", r.status() == 500 && String.valueOf(r.obj().get("error")).contains(rel) && ask(s, "/four/scenes/m1/s1").status() == 500);
        c.check("… and the rest of the story still answers", ask(s, "/four/chapters").status() == 200 && ask(s, "/four/chapters/m2").status() == 200);
        Files.writeString(body, keep, StandardCharsets.UTF_8);

        Map<String, Object> save = s.post("/api/test/call/four", map("op", "begin", "paths", Py.list("index/places.json"), "bases", map(), "writer", "Tester", "restored", "")).obj();
        c.check("(a save's turn doesn't stop reading)", !Boolean.TRUE.equals(save.get("ok")) || ask(s, "/four").status() == 200);
        writeJson(lib.resolve("four/versions").resolve(rel.substring(0, rel.length() - 5)).resolve("20261201-101010-0123456789abcdef-0.json"), map("key", "episode:m1", "_by", "Asha", "_at", "2026-12-01T10:10:10"));
        r = ask(s, "/four/history/" + TestServer.quote("bodies") + "/" + TestServer.quote(detailFile("episode:m1")));
        List<Object> by = new ArrayList<>();
        for (Object v : asList(r.obj().get("versions"))) by.add(asMap(v).get("by"));
        c.check("a file's kept versions are listed, and one can be read", r.status() == 200 && by.equals(List.of("Asha"))
                && String.valueOf(ask(s, "/four/history/" + rel + "/" + at(r.body(), "versions", 0, "name")).obj().get("text")).contains("Asha"));
        c.check("history is only of the story's own files", ask(s, "/four/history/..%2f..%2fone/data.json/x").status() == 404 && ask(s, "/four/history").status() == 404);
        writeLayout4(lib.resolve("four/backups/data-20261101-090000"), d);
        List<Object> backups = new ArrayList<>();
        for (Object x : asList(ask(s, "/four/backups").obj().get("backups"))) backups.add(asMap(x).get("name"));
        c.check("the backups are listed", backups.equals(List.of("data-20261101-090000")));
        if (!Kit.ON_WINDOWS) {
            Files.move(lib.resolve("four/bodies"), lib.resolve("outside"));
            Files.createSymbolicLink(lib.resolve("four/bodies"), lib.resolve("outside"));
            r = ask(s, "/four/scenes/m1/s1");
            c.check("nothing is read through a shortcut", !PyJson.dumps(r.body()).contains("One two"));
        }
    }
}
