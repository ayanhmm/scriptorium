package scriptorium.review;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.PyJson;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static testsupport.Py.asMap;
import static testsupport.Py.list;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test groups: review and review2 (review_checks.py): fixes from the 2026-12-09 review, each check failing on the code
 * before its fix. review sees them from outside; review2, the Low ones, is in Review2Checks.
 */
public final class ReviewTest {
    private ReviewTest() {}

    /** The test call of a story (/api/test/call/), as the page's saving makes it. */
    static Map<String, Object> call(TestServer s, String folder, Map<String, Object> m) throws IOException { return s.post("/api/test/call/" + folder, m).obj(); }

    /** os.listdir, sorted; none when the folder isn't there. */
    static List<String> names(Path dir) throws IOException {
        if (!Files.isDirectory(dir)) return List.of();
        try (Stream<Path> s = Files.list(dir)) {
            return s.map(p -> p.getFileName().toString()).sorted().toList();
        }
    }

    /** Every file under a folder, as a path inside it, sorted. */
    private static List<String> walked(Path dir) throws IOException {
        List<String> out = new ArrayList<>();
        for (Path f : AppFolder.files(dir)) out.add(Kit.inside(f, dir));
        return out;
    }

    private static String error(Map<String, Object> a) { return a.get("error") instanceof String e ? e : ""; }

    public static void review(Checks c) throws Exception {
        Path lib = AppFolder.scratch(), home = AppFolder.scratch(), outside = AppFolder.scratch();
        try {
            Files.createDirectories(home.resolve(".Trash"));
            Map<String, String> env = Map.of("HOME", home.toString());
            try (TestServer s = TestServer.start(lib, env)) {
                review1to5(c, s, lib, home, outside);
            }
            // 6. a story too large for the memory gets an answer, and the server goes on (here with a small ceiling); with the normal ceiling it is fine
            Map<String, Object> big = story("Big");
            asMap(asMap(asMap(asMap(big.get("details")).get("char:Mira")).get("text"))).put("premise", "Mira’s note. ".repeat(1_700_000));   // about 20 MB, with a curly quote (two bytes a letter inside Java)
            String body = PyJson.dumps(big, false);
            try (TestServer small = TestServer.start(lib, Map.of("HOME", home.toString(), "SCRIPTORIUM_HEAP", "96m"))) {
                long t0 = System.nanoTime();
                Integer st6;
                try {
                    st6 = small.req("POST", "/api/viewable/linked", body).status();
                } catch (IOException e) {
                    st6 = null;
                }
                c.check("#6 a story too large for the memory the server may use is answered (507), not left hanging", st6 != null && st6 == 507 && System.nanoTime() - t0 < 15e9, st6);
                c.check("#6 and the server goes on answering", small.get("/").status() == 200);
            }
            try (TestServer s = TestServer.start(lib, env)) {
                var a = s.req("POST", "/api/viewable/linked", body);
                c.check("#6 with the normal memory ceiling a 20 MB story is fine", a.status() == 200 && a.body().length > 20_000_000, a.status());
            }
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(home);
            AppFolder.delete(outside);
        }
    }

    private static void review1to5(Checks c, TestServer s, Path lib, Path home, Path outside) throws IOException {
        // 1. a "fresh" save on a story another window has split since: refused, every file listed, nothing removed
        Path split = lib.resolve("split");
        writeLayout4(split, story("Split"));
        List<String> before = walked(split);
        Map<String, Object> b = call(s, "split", map("op", "begin", "paths", list(), "bases", map(), "fresh", true, "writer", "Late tab"));
        Map<String, Object> conflicts = asMap(b.get("conflicts"));
        c.check("#1 a first save from a page opened before another window split the story is refused, with every piece to merge, and nothing is removed", Boolean.FALSE.equals(b.get("ok")) && conflicts.containsKey("entries/" + detailFile("char:Mira"))
                && conflicts.containsKey("data.json") && walked(split).equals(before) && !Files.exists(split.resolve(".saving")), b);
        int st = s.post("/api/save/split", map("files", map(), "removed", list(), "bases", map(), "fresh", true)).status();
        c.check("(2026-12-09 mac/web #27) the older one-request save the page never used is gone (404), and the story's pieces stay", st == 404 && Files.isDirectory(split.resolve("entries")), st);
        // 3. the first save of a story still in one file keeps that file whole first
        writeJson(lib.resolve("single/data.json"), story("Single"));
        b = call(s, "single", map("op", "begin", "paths", list(), "bases", map(), "fresh", true, "writer", "A"));
        call(s, "single", map("op", "end", "lock", b.get("lock")));
        List<String> kept = names(lib.resolve("single/backups")).stream().filter(n -> n.endsWith("-before-split.json")).toList();
        c.check("#3 the first save into pieces of a one-file story keeps it whole first (a before-split backup), even when the page doesn't ask", Boolean.TRUE.equals(b.get("ok")) && !kept.isEmpty()
                && "Single".equals(asMap(loadJson(lib.resolve("single/backups").resolve(kept.get(0))).get("meta")).get("title")), b);
        // 4. nothing is written through a shortcut folder: rename, dropping a conflicted copy, pictures
        Path linked = lib.resolve("linked");
        writeLayout4(linked, story("Linked"));
        Files.createSymbolicLink(linked.resolve("versions"), outside);
        Map<String, Object> a = s.shelf(map("type", "rename", "folder", "linked", "title", "Linked, renamed")).obj();
        writeJson(linked.resolve("data 2.json"), loadJson(linked.resolve("data.json"), Map.of()));
        Map<String, Object> r = call(s, "linked", map("op", "dropCopy", "copy", "data 2.json"));
        Files.write(Files.createDirectories(outside.resolve("pics")).resolve("secret.png"), "\u0089PNG secret".getBytes(StandardCharsets.ISO_8859_1));
        writeLayout4(lib.resolve("pics"), story("Pics"));
        Files.createSymbolicLink(lib.resolve("pics/images"), outside.resolve("pics"));
        int stp = s.post("/api/image/pics", map("ext", "png", "data", "iVBORw0KGgo=")).status();
        int sti = s.get("/img/pics/secret.png").status();
        c.check("#4 renaming a story whose versions/ folder is a shortcut is refused, and says why", error(a).contains("shortcut") && "Linked".equals(asMap(loadJson(linked.resolve("data.json")).get("meta")).get("title")), a);
        c.check("#4 dropping a conflicted copy there is refused too", Boolean.FALSE.equals(r.get("ok")) && error(r).contains("shortcut") && Files.exists(linked.resolve("data 2.json")), r);
        c.check("#4 a story whose images/ folder is a shortcut neither takes nor sends pictures through it", stp == 400 && sti == 404 && names(outside.resolve("pics")).equals(List.of("secret.png")), stp + " " + sti);
        c.check("#4 nothing was written outside the story", names(outside).equals(List.of("pics")), names(outside));
        // 5. rename, duplicate and delete take the story's turn: refused while someone saves
        writeLayout4(lib.resolve("busy"), story("Busy"));
        b = call(s, "busy", map("op", "begin", "paths", list(), "bases", map(), "writer", "Priya"));
        Map<String, Object> rn = s.shelf(map("type", "rename", "folder", "busy", "title", "Renamed while Priya saves")).obj();
        Map<String, Object> du = s.shelf(map("type", "duplicate", "folder", "busy")).obj();
        Map<String, Object> de = s.shelf(map("type", "delete", "folder", "busy")).obj();
        c.check("#5 while someone is saving a story, Rename, Duplicate and Delete wait their turn and say who is saving", Stream.of(rn, du, de).allMatch(x -> error(x).contains("Priya is saving this story"))
                && "Busy".equals(asMap(loadJson(lib.resolve("busy/data.json")).get("meta")).get("title")) && !Files.exists(lib.resolve("busy-copy")) && Files.isDirectory(lib.resolve("busy")), List.of(rn, du, de));
        call(s, "busy", map("op", "end", "lock", b.get("lock")));
        Map<String, Object> rn2 = s.shelf(map("type", "rename", "folder", "busy", "title", "Renamed after")).obj();
        Map<String, Object> de2 = s.shelf(map("type", "delete", "folder", "busy")).obj();
        c.check("#5 once the save is over they go ahead, and leave no turn held behind", rn2.equals(map("ok", true)) && de2.equals(map("ok", true)) && Kit.inTrash(home, "busy") && !Files.exists(home.resolve(".Trash/busy/.saving")), List.of(rn2, de2));
    }

    public static void review2(Checks c) throws Exception { Review2Checks.run(c); }
}
