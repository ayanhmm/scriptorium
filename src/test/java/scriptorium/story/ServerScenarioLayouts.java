package scriptorium.story;

import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.PyJson;
import testsupport.StoryFixtures;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static scriptorium.story.ServerScenario.Saved;
import static scriptorium.story.ServerScenario.at;
import static scriptorium.story.ServerScenario.exists;
import static scriptorium.story.ServerScenario.isDir;
import static scriptorium.story.ServerScenario.load;
import static scriptorium.story.ServerScenario.names;
import static scriptorium.story.ServerScenario.num;
import static scriptorium.story.ServerScenario.read;
import static scriptorium.story.ServerScenario.str;
import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.list;
import static testsupport.Py.map;
import static testsupport.Py.truthy;
import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.diskStamp;
import static testsupport.StoryFixtures.save4;
import static testsupport.StoryFixtures.story;

/** Part of group "server": converting the older layouts (snapshots kept apart), new, rename, duplicate and delete, folder names, trimming backups, and bad input. */
final class ServerScenarioLayouts {
    private ServerScenarioLayouts() {}

    static void run(Checks c, ServerScenario x) throws IOException {
        Path lib = x.lib;
        // converting the layouts before this one, and snapshots kept apart in snaps/
        Map<String, Object> d4 = story("Older Layout");
        Map<String, Object> sc0 = asMap(at(d4, "details", "episode:m1", "scenes"));
        String tid0 = sc0.keySet().iterator().next();
        Map<String, Object> scene = asMap(asList(sc0.get(tid0)).get(0));
        scene.put("snaps", list(map("id", "q1", "name", "First go", "at", "2026-11-01T10:00", "title", scene.get("title"), "text", "An earlier draft of the lantern scene.")));
        String m1 = detailFile("episode:m1");
        for (int lay : new int[] {2, 3}) {
            Path ol = lib.resolve("older" + lay);
            if (lay == 2) StoryFixtures.writeLayout2(ol, d4);
            else StoryFixtures.writeLayout3(ol, d4);
            Answer a = x.get("/story/older" + lay + "/chart");
            String pg = a.text();
            c.check("a story in layout " + lay + " opens whole, and the page knows it must be converted", a.status() == 200 && pg.contains("Silver compass") && pg.contains("\"layout\": " + lay) && pg.contains("An earlier draft"));
            Saved sv = x.postSave("older" + lay, save4(ol, d4).fresh(true).migrate(true).text());
            List<String> bkOld = names(ol.resolve("backups")).stream().filter(n -> n.contains("before-split")).toList();
            Map<String, Object> wholeOld = bkOld.isEmpty() ? Map.of() : load(ol.resolve("backups").resolve(bkOld.get(0)));
            c.check("its first save converts layout " + lay + ": the older folders go, layout 4's are written, and the story as it was is kept whole (before-split)", sv.status() == 200 && !exists(ol.resolve("details")) && num(at(load(ol.resolve("data.json")), "meta", "layout"), 4) && names(ol.resolve("snaps")).equals(List.of(m1)) && "Older Layout".equals(at(wholeOld, "meta", "title")) && truthy(at(wholeOld, "details", "episode:m1")) && !asMap(wholeOld.get("meta")).containsKey("layout"), sv);
        }
        Path o3 = lib.resolve("older3");
        Map<String, Object> ent = asMap(at(load(o3.resolve("entries").resolve(m1)), "scenes", tid0, 0));
        c.check("snapshots live only in snaps/; a scene's description has its word count and preview, not its text", !ent.containsKey("snaps") && !ent.containsKey("text") && ent.get("words") instanceof Long && !read(o3.resolve("bodies").resolve(m1)).contains("snaps"));
        Answer a = x.get("/story/older3/chart");
        String pg = a.text();
        String rd = x.post("/api/test/call/older3", PyJson.dumps(map("op", "read", "path", "snaps/" + m1))).text();
        c.check("it opens again as its files, descriptions only (lazy); snapshots are read on request", a.status() == 200 && !pg.contains("An earlier draft") && pg.contains("Silver compass") && pg.contains("\"__pieces\": 4") && pg.contains("\"lazy\": true") && rd.contains("An earlier draft"));

        // the stories screen: new, rename, duplicate, delete
        Map<String, Object> made0 = x.shelf(map("type", "new", "title", "Browser Tale", "demo", true));
        String open = str(made0.get("open"));
        Map<String, Object> made = load(lib.resolve(open).resolve("data.json"));
        c.check("a new story can start with the example names", "Browser Tale".equals(at(made, "meta", "title")) && asList(made.get("entities")).size() == 8 && !truthy(made.get("keys")));
        x.shelf(map("type", "rename", "folder", open, "title", "Renamed Tale"));
        c.check("rename changes the title", "Renamed Tale".equals(at(load(lib.resolve(open).resolve("data.json")), "meta", "title")));
        x.shelf(map("type", "duplicate", "folder", open));
        c.check("duplicate adds a copy", names(lib).stream().anyMatch(n -> Files.isRegularFile(lib.resolve(n).resolve("data.json")) && "Renamed Tale copy".equals(at(load(lib.resolve(n).resolve("data.json")), "meta", "title"))));
        x.shelf(map("type", "delete", "folder", open));
        c.check("delete moves the story to the Trash", !exists(lib.resolve(open)) && Kit.inTrash(x.home, open));

        // story folder names
        String ac = "Récit d’été", recit = "Récit dété", hindi = "रामायण (old) — the owner's";   // (ac: no such folder: a name it would allow, but not there)
        AppFolder.copy(o3, lib.resolve(recit));
        a = x.get("/story/" + TestServer.quotePath(recit) + "/chart");
        AppFolder.copy(o3, lib.resolve(hindi));
        c.check("a story folder with an accented name opens, as in the Mac app", a.status() == 200 && a.text().contains("Silver compass") && x.get("/story/" + TestServer.quotePath(ac)).status() == 404 && x.get("/story/" + TestServer.quotePath("a/b")).status() == 404);
        c.check("story folder names follow one rule in all three versions: Devanagari, apostrophes, brackets and dashes open; a slash or a leading dot never", x.get("/story/" + TestServer.quotePath(hindi)).status() == 200 && x.get("/story/" + TestServer.quotePath(".hidden")).status() == 404);
        Path bk = lib.resolve(recit).resolve("backups");
        String aq = "/api/test/call/" + TestServer.quotePath(recit);
        Files.createDirectories(bk);
        for (int i = 0; i < 60; i++) Files.writeString(bk.resolve(String.format("data-2000%04d-000000.json", i)), "{}");
        long nFiles = names(bk).stream().filter(n -> n.endsWith(".json")).count();
        Map<String, Object> r = x.post(aq, PyJson.dumps(map("op", "begin", "paths", list("data.json"), "bases", map("data.json", diskStamp(lib.resolve(recit), "data.json")), "backup", true))).obj();
        x.post(aq, PyJson.dumps(map("op", "end")));
        c.check("a folder copy trims only older folder copies, never the whole-story backups (each kind keeps its newest 60)", truthy(r.get("ok")) && truthy(r.get("backedUp")) && names(bk).stream().filter(n -> n.endsWith(".json")).count() == nFiles && nFiles >= 60 && names(bk).stream().filter(n -> isDir(bk.resolve(n))).count() == 1, r);

        // 28 (2026-12-09 mac/web review): bad input is answered, never a dropped connection
        StoryFixtures.writeJson(lib.resolve("odd-moments/data.json"), StoryFixtures.with(story("Odd moments"), "moments", 5L));
        a = x.get("/");
        c.check("#28 (2026-12-09) a hand-copied story with \"moments\": 5 does not empty the stories screen, and the pages may not be framed", a.status() == 200 && a.text().contains("The Salt Road") && "DENY".equals(a.header("X-Frame-Options")));
        c.check("#28 (2026-12-09) a request with a bad length is answered, and a stray cookie that is not ASCII does not stop the server", x.req("POST", "/api/stories", "{}", Map.of("X-TL", "1", "Content-Length", "-5"), true, null).status() == 400 && List.of(200, 401).contains(x.req("GET", "/", null, Map.of("Cookie", "tl" + x.port + "=é; tl" + x.port + "=" + x.token), false, null).status()) && x.get("/").status() == 200);
    }
}
