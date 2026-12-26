package scriptorium.review;

import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.PyJson;
import testsupport.Sweep;
import testsupport.TestServer;

import java.io.File;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.FileTime;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static scriptorium.review.ReviewTest.call;
import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.list;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/** Test group: review2. Fixes from the 2026-12-09 review, the Low ones (each check fails on the code before its fix). */
final class Review2Checks {
    private Review2Checks() {}

    private static final Pattern ADDONS = Pattern.compile("var ADDONS = (\\{[^;]*\\});");

    static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch(), outside = AppFolder.scratch();
        try {
            writeLayout4(lib.resolve("tale"), story());
            c.check("#15 the checks never run git", !runsGit());
            // 32: a port that is taken: the server takes another, and the checks follow the link it prints
            ServerSocket busy = new ServerSocket(0, 1, InetAddress.getByName("127.0.0.1"));
            int taken = busy.getLocalPort();
            try (TestServer s = TestServer.start(lib, Map.of(), taken, List.of())) {
                c.check("#32 when the port asked for is taken, the checks talk to the port the server really took", s.port != taken && s.get("/").status() == 200, s.port);
                busy.close();
                lowOnes(c, s, lib, outside);
            } finally {
                busy.close();
            }
            // 24: folder names the same whatever the Mac's language
            try (TestServer s = TestServer.start(lib, Map.of("JAVA_TOOL_OPTIONS", "-Duser.language=tr -Duser.country=TR"))) {
                c.check("#24 with Turkish as the language, “Istanbul Ideas” still gets the folder istanbul-ideas", "istanbul-ideas".equals(s.shelf(map("type", "new", "title", "Istanbul Ideas")).obj().get("open")));
            }
            addons(c, lib);
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(outside);
        }
        rebuilds(c);
    }

    /**
     * Whether any check starts git: the Java checks (src/test/java) and the Python ones still in src/test/checks (map_check.py
     * is the map tool the workflow runs, not a check, and lists the files git knows). The words are built up, so this file
     * doesn't find itself.
     */
    private static boolean runsGit() throws IOException {
        String git = "\"" + "git\"", pyGit = "[\"" + "git\"", ignore = "check" + "-ignore";
        for (Path f : AppFolder.files(Kit.HOME.resolve("src/test/java"))) {
            String t = f.toString().endsWith(".java") ? Kit.read(f) : "";
            if (t.contains(git) || t.contains(ignore)) return true;
        }
        for (Path f : AppFolder.files(Kit.HOME.resolve("src/test/checks"))) {
            String n = f.getFileName().toString();
            if (!f.getParent().equals(Kit.HOME.resolve("src/test/checks")) || !n.endsWith(".py") || n.equals("map_check.py")) continue;
            String t = Kit.read(f);
            if (t.contains(pyGit) || t.contains(ignore)) return true;
        }
        return false;
    }

    private static void lowOnes(Checks c, TestServer s, Path lib, Path outside) throws IOException {
        // 16: JSON: only real hex escapes and 0-9 digits; half an emoji kept as an escape
        Map<String, Object> w = call(s, "tale", map("op", "begin", "paths", list("bodies/char--New.json"), "bases", map(), "writer", "A"));
        Map<String, Object> r = call(s, "tale", map("op", "write", "path", "bodies/char--New.json", "text", "{\"key\": \"char:New\", \"x\": \"\\u+041\"}", "lock", w.get("lock")));
        call(s, "tale", map("op", "end", "lock", w.get("lock")));
        c.check("#16 a file with a \\u escape that isn't four hex digits is refused (the other versions couldn't read it)", Boolean.FALSE.equals(r.get("ok")) && !Files.exists(lib.resolve("tale/bodies/char--New.json")), r);
        writeJson(lib.resolve("fine/data.json"), story("Fine"));
        Files.writeString(Files.createDirectories(lib.resolve("odd-digit")).resolve("data.json"), "{\"version\": 4, \"meta\": {\"title\": \"Odd\", \"n\": 1.\u0663}}", StandardCharsets.UTF_8);
        Answer a = s.get("/");
        c.check("#16 one story with a damaged data.json (a non-Latin digit) doesn't stop the stories screen listing the others", a.status() == 200 && a.text().contains("Fine"), a.status());
        a = s.shelf(map("type", "new", "title", "Half \ud83d"));
        String raw = a.status() == 200 ? new String(Files.readAllBytes(lib.resolve(String.valueOf(a.obj().getOrDefault("open", "x"))).resolve("data.json")), StandardCharsets.UTF_8) : "";   // (read leniently, as surrogatepass)
        c.check("#16 half of an emoji in a title is kept as an escape, never turned into ?", raw.contains("\\ud83d") && !raw.contains("\"Half ?"), a.text());
        // 17: a folder named with __DATA__
        writeJson(lib.resolve("notes__DATA__/data.json"), story("Underscores"));
        String page = s.get("/story/notes__DATA__/chart").text();
        c.check("#17 a story folder named “notes__DATA__” opens: the page is filled in one pass", page.contains("\"story\": \"notes__DATA__\"") && count(page, "<script id=\"data\" type=\"application/json\">{") == 1);
        // 21: reads never follow a shortcut
        Files.writeString(outside.resolve("secret.json"), "{\"key\": \"char:Zed\", \"text\": {\"premise\": \"OUTSIDE SECRET\"}}");
        Path zed = Files.createSymbolicLink(lib.resolve("tale/bodies/char--Zed.json"), outside.resolve("secret.json"));
        r = call(s, "tale", map("op", "read", "path", "bodies/char--Zed.json"));
        c.check("#21 a story's file that is a shortcut is not read through", !PyJson.dumps(r).contains("OUTSIDE SECRET"), r);
        Files.delete(zed);
        Files.createSymbolicLink(lib.resolve("linked-story"), lib.resolve("fine"));
        c.check("#21 a story folder that is a shortcut is not a story", s.get("/story/linked-story").status() == 404);
        // 22: one presence file that can't be removed doesn't stop presence
        Path pd = Files.createDirectories(lib.resolve("tale/.presence"));
        Files.writeString(pd.resolve("oldWindow01.json"), "{\"id\": \"oldWindow01\", \"t\": 1}");
        Files.setLastModifiedTime(pd.resolve("oldWindow01.json"), FileTime.fromMillis(1000));
        writeJson(pd.resolve("priyaWin01.json"), map("id", "priyaWin01", "name", "Priya", "t", System.currentTimeMillis()));
        File folder = pd.toFile();
        folder.setWritable(false, false);   // (as chmod 555)
        try {
            r = call(s, "tale", map("op", "presence"));
        } finally {
            folder.setWritable(true, true);
        }
        List<Object> people = asList(r.get("people")).stream().map(p -> asMap(p).get("name")).toList();
        c.check("#22 a stale presence file that can't be removed is skipped; the others are still listed", Boolean.TRUE.equals(r.get("ok")) && people.equals(List.of("Priya")), r);
        // 25: a title cut at 120 characters is never cut through an emoji
        a = s.shelf(map("type", "new", "title", "x".repeat(119) + "\uD83D\uDE00" + "tail"));
        Object t = asMap(asMap(loadJson(lib.resolve(String.valueOf(a.obj().getOrDefault("open", "x"))).resolve("data.json"), Map.of())).get("meta")).getOrDefault("title", "");
        c.check("#25 a title cut at 120 characters keeps whole characters (an emoji is never turned into ?)", t.equals("x".repeat(119) + "\uD83D\uDE00"), t);
        // 26: clips answer byte ranges
        a = s.req("GET", "/video/board.mp4", null, Map.of("Range", "bytes=0-1"), false, null);
        c.check("#26 the front page's clips answer part requests (Safari asks for them)", a.status() == 206 && a.body().length == 2 && a.header("content-range").startsWith("bytes 0-1/") && a.header("accept-ranges").equals("bytes"), a.headers());
        a = s.req("GET", "/video/board.mp4", null, Map.of("Range", "bytes=0-99999999999999999999"), false, null);
        c.check("a byte range too big for a number is answered 416, not a server error", a.status() == 416 && a.header("content-range").startsWith("bytes */"), a.status());
    }

    private static Object parsed(String json) {
        try {
            return scriptorium.util.Json.parse(json);
        } catch (scriptorium.util.Json.Bad e) {
            return null;
        }
    }

    private static int count(String s, String part) {
        int n = 0;
        for (int i = s.indexOf(part); i >= 0; i = s.indexOf(part, i + part.length())) n++;
        return n;
    }

    /** 18, 19, 20: broken add-ons are left out and the app starts; a part listed twice goes in once. And #27, #34, #35 in the sources. */
    private static void addons(Checks c, Path lib) throws IOException {
        String page;
        try (TestServer s = TestServer.start(lib, Map.of("SCRIPTORIUM_ADDONS", Kit.HOME.resolve("src/test/checks/fixtures/addons").toString()))) {
            page = s.get("/story/tale/chart").text();
            Matcher m = ADDONS.matcher(page);
            String part = m.find() ? m.group(1) : null;
            Object on = part == null ? null : parsed(part);
            String out = String.join("\n", s.lines);
            c.check("#18 the app starts with broken add-ons around, and leaves each out with a note (a closing script tag, a closing style tag, Java that fails to start, Java that doesn't build)", map("scene-board", true).equals(on == null ? map() : on)
                    && List.of("bad-script: the page part", "bad-style: the page part", "bad-start: left out (its server part failed to start", "bad-build: left out until it is complete").stream().allMatch(out::contains), on);
            c.check("a page part that mentions __DATA__ or __SERVER__ is left out with a note, and the app still starts (it used to stop)", out.contains("bad-marker: the page part") && part != null && !part.contains("\"maps\"") && s.get("/story/tale").status() == 200);
            c.check("#19 a page part listed twice goes into the page once", count(page, "window.__testAddon = ADDONS['scene-board'] === true;") == 1);
            c.check("#20 a style part holding </style is refused (it would end the page's styles)", !page.contains(".x { color: red; }"));
        }
        String src = Kit.javaSources();
        c.check("#27 a viewable copy made without an add-on says so (no administrator to contact)", Kit.read("static/page/js/core/opening.js").contains("This copy was made without") && Kit.read("static/page/js/chart/drawing.js").contains("This copy was made without the timeline chart"));
        c.check("#34 no dead code (recordReplaced, pieceBytes) and one rule for “has it changed”", !src.contains("recordReplaced") && !src.contains("pieceBytes") && !src.contains("== null ? base != null"));
        c.check("#35 the core keeps no writing-desk styles, and App's comment says what needs the secret", !Kit.pageCss().contains("wrjump") && src.contains("except the icons and the website's pages"));
    }

    /** 30: run.sh rebuilds when a source's content changes, whatever its date; 31: the clean-up. */
    private static void rebuilds(Checks c) throws IOException {
        Path app = AppFolder.scratch();
        try {
            for (String d : List.of("src", "static")) AppFolder.copy(Kit.HOME.resolve(d), app.resolve(d));
            Files.copy(Kit.HOME.resolve("run.sh"), app.resolve("run.sh"), StandardCopyOption.COPY_ATTRIBUTES);
            Files.createDirectories(app.resolve("user-additional-features"));
            Map<String, String> env = Map.of("SCRIPTORIUM_CLASSES", app.resolve("classes").toString());
            List<String> build = List.of(app.resolve("run.sh").toString(), "--build-only");
            Kit.Ran b1 = Kit.run(build, env, null, 120);
            Path f = app.resolve("src/main/java/scriptorium/config/StorageRules.java");
            Files.writeString(f, "\n// a change saved with an old date\n", java.nio.file.StandardOpenOption.APPEND);
            Files.setLastModifiedTime(f, FileTime.fromMillis(1000));
            Kit.Ran b2 = Kit.run(build, env, null, 120);
            c.check("#30 run.sh builds again when a source changes, even if the file's date is older than the last build", b1.out().contains("Building") && b2.out().contains("Building"), b1.out() + b2.out());
            // 31: the clean-up can remove a scratch folder a test left unreadable
            Path junk = AppFolder.scratch();
            File locked = Files.createDirectories(junk.resolve("locked")).toFile();
            locked.setReadable(false, false);
            locked.setWritable(false, false);
            locked.setExecutable(false, false);
            Files.setLastModifiedTime(junk, FileTime.fromMillis(1000));
            Sweep.old();
            c.check("#31 the clean-up removes old scratch folders, unreadable parts too", !Files.exists(junk));
        } finally {
            AppFolder.delete(app);
        }
    }
}
