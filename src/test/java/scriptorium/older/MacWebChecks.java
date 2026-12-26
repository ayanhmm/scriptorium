package scriptorium.older;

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
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/** Test group: mac_web. The server side of the 2026-12-09 Mac app and web review's fixes (each check fails on the code before its fix). */
final class MacWebChecks {
    private MacWebChecks() {}

    /** A save call to the test address: its answer as a JSON object (an empty one when it isn't). */
    static Map<String, Object> call(TestServer s, String folder, Map<String, Object> m) throws IOException {
        return s.post("/api/test/call/" + TestServer.quotePath(folder), m).obj();
    }

    static Map<String, Object> begin(String writer, boolean fresh) {
        Map<String, Object> m = map("op", "begin", "paths", Py.list(), "bases", map());
        if (fresh) m.put("fresh", true);
        m.put("writer", writer);
        return m;
    }

    /** The answer as Python's json.dumps of what s.post gave: its JSON, or its text when it isn't JSON. */
    static String dumped(Answer a) {
        Object j = a.json();
        return PyJson.dumps(j == null ? a.text() : j);
    }

    /** The .json files in a folder. */
    static List<String> jsonFiles(Path dir) throws IOException {
        try (Stream<Path> s = Files.list(dir)) {
            return s.map(p -> p.getFileName().toString()).filter(n -> n.endsWith(".json")).toList();
        }
    }

    static Object modified(TestServer s, String folder) throws IOException {
        for (Object x : asList(Kit.storiesListed(s).get("stories"))) if (folder.equals(asMap(x).get("folder"))) return asMap(x).get("modified");
        throw new IOException("the stories screen does not list " + folder);
    }

    static boolean holds(Object conflicts, String k) {
        if (conflicts instanceof Map<?, ?> m) return m.containsKey(k);
        if (conflicts instanceof List<?> l) return l.contains(k);
        return false;
    }

    static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch(), outside = AppFolder.scratch();
        try {
            checks(c, lib, outside);
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(outside);
        }
    }

    private static void checks(Checks c, Path lib, Path outside) throws Exception {
        // 22: a split story whose data.json can't be read this instant
        writeLayout4(lib.resolve("half"), story());
        Files.writeString(lib.resolve("half/data.json"), "{ being written", StandardCharsets.UTF_8);
        // 23: a version folder that is a shortcut; the suggestions folder a shortcut
        writeLayout4(lib.resolve("tale"), story());
        Files.createDirectories(outside.resolve("vers"));
        writeJson(outside.resolve("vers/20991231-000000-0123456789abcdef-0.json"), map("_by", "OUTSIDE SECRET", "meta", map("title", "OUTSIDE SECRET")));
        Files.createDirectories(lib.resolve("tale/versions"));
        Files.createSymbolicLink(lib.resolve("tale/versions/data"), outside.resolve("vers"));
        Files.createDirectories(outside.resolve("sugg/tale/aset"));
        writeJson(outside.resolve("sugg/tale/aset/data.json"), map("version", 4L, "meta", map("title", "OUTSIDE SET")));
        // 25: a shortcut deep inside an old backup
        writeLayout4(lib.resolve("bk"), story());
        Files.createDirectories(lib.resolve("bk/backups/data-20260101-120000/entries"));
        Files.createSymbolicLink(lib.resolve("bk/backups/data-20260101-120000/entries/x.json"), Path.of("/etc/hosts"));
        // 26: stories in one file with 61 whole-story backups already
        for (String f : List.of("old-split", "old-rename")) {
            writeJson(lib.resolve(f).resolve("data.json"), story("Old"));
            for (long i = 0; i < 61; i++) writeJson(lib.resolve(f).resolve("backups").resolve(String.format("data-20200101-0000%02d.json", i)), map("n", i));
        }
        // 39: a story in pieces whose data.json and card are old
        writeLayout4(lib.resolve("dated"), story("Dated"));
        writeJson(lib.resolve("dated/card.json"), map("v", 1L, "folder", "dated", "title", "Dated", "chapters", 8L, "saved", 1000L));
        Files.setLastModifiedTime(lib.resolve("dated/data.json"), FileTime.fromMillis(1000));
        TestServer s = TestServer.start(lib);
        try {
            Answer na = s.shelf(map("type", "new", "title", "Agent suggestions"));
            Object open = na.obj().get("open");
            c.check("#38 a story titled \"Agent suggestions\" gets a folder of its own, not the suggestions folder", na.status() == 200 && open != null && !"agent-suggestions".equals(open));
            if (Files.exists(lib.resolve("agent-suggestions"), LinkOption.NOFOLLOW_LINKS)) {   // (on code without #38's fix the new story took the name: moved aside, so the checks below still run)
                Files.move(lib.resolve("agent-suggestions"), outside.resolve("taken-name"));
            }
            Files.createSymbolicLink(lib.resolve("agent-suggestions"), outside.resolve("sugg"));   // (made after #38, so its folder name is free then)
            Map<String, Object> b = call(s, "half", begin("Late", true));
            c.check("#22 a fresh save on a split story whose data.json can't be read this instant is refused, and its pieces stay",
                    Boolean.FALSE.equals(b.get("ok")) && holds(b.get("conflicts"), "index/cast.json") && Files.isRegularFile(lib.resolve("half/index/cast.json")));
            String vl = PyJson.dumps(s.versions("tale", "data.json"));
            Object one = s.get("/api/stories/tale/history/data.json/20991231-000000-0123456789abcdef-0.json").json();
            c.check("#23 History never lists or reads versions through a version folder that is a shortcut", !vl.contains("OUTSIDE SECRET") && !vl.contains("20991231") && Py.get(one, "text", null) == null);
            String sets = dumped(s.post("/api/stories/tale/addons/suggestions", map()));
            Map<String, Object> got = s.post("/api/stories/tale/addons/suggestion", map("name", "aset")).obj();
            c.check("#23 suggestions in an agent-suggestions folder that is a shortcut are neither listed nor read", !sets.contains("OUTSIDE SET") && Boolean.FALSE.equals(got.get("ok")));
            Map<String, Object> b1 = call(s, "bk", begin("A", false));
            call(s, "bk", map("op", "end", "lock", b1.get("lock")));
            Files.createDirectories(outside.resolve("vers2"));
            Files.createDirectories(lib.resolve("bk/versions/bodies"));
            Files.createSymbolicLink(lib.resolve("bk/versions/bodies/char--Mira"), outside.resolve("vers2"));
            Map<String, Object> b2 = call(s, "bk", begin("A", false));
            c.check("#25 a shortcut deep inside an old backup no longer stops a save; one in place of a version folder still does",
                    Boolean.TRUE.equals(b1.get("ok")) && Boolean.FALSE.equals(b2.get("ok")) && String.valueOf(Py.truthy(b2.get("error")) ? b2.get("error") : "").contains("shortcut"));
            b = call(s, "old-split", begin("A", true));
            call(s, "old-split", map("op", "end", "lock", b.get("lock")));
            List<String> kept = jsonFiles(lib.resolve("old-split/backups"));
            c.check("#26 the whole-story backup before the first save into pieces is kept, and only the newest 60 such backups stay",
                    Boolean.TRUE.equals(b.get("ok")) && kept.size() == 60 && kept.stream().anyMatch(n -> n.endsWith("-before-split.json")));
            Map<String, Object> r1 = s.shelf(map("type", "rename", "folder", "old-rename", "title", "Renamed once")).obj();
            Map<String, Object> r2 = s.shelf(map("type", "rename", "folder", "old-rename", "title", "Renamed twice")).obj();
            List<String> renamed = jsonFiles(lib.resolve("old-rename/backups"));
            c.check("#26 two renames in the same second keep two before-rename backups (named apart), and only the newest 60 stay",
                    Py.truthy(r1.get("ok")) && Py.truthy(r2.get("ok")) && renamed.size() == 60 && renamed.stream().filter(n -> n.contains("-before-rename")).count() == 2);
            double before = ((Number) modified(s, "dated")).doubleValue();
            b = call(s, "dated", begin("A", false));
            call(s, "dated", map("op", "end", "lock", b.get("lock"), "card", map("title", "Dated", "chapters", 8L)));
            double after = ((Number) modified(s, "dated")).doubleValue();
            c.check("#39 after a save the stories screen shows the save's time (the card keeps it), though data.json was not written",
                    before < 1e12 && after > 1.7e12 && loadJson(lib.resolve("dated/card.json")).get("saved") instanceof Long);
        } finally {
            s.stop();
        }
        Files.delete(lib.resolve("agent-suggestions"));   // 40: a set over the limit, in a real suggestions folder
        Path huge = lib.resolve("agent-suggestions/dated/huge");
        Files.createDirectories(huge.resolve("bodies"));
        writeJson(huge.resolve("data.json"), map("version", 4L, "meta", map("title", "Huge")));
        String big = "{\"a\": \"" + "x".repeat(9_000_000) + "\"}";
        for (int i = 0; i < 7; i++) Files.writeString(huge.resolve("bodies/x" + i + ".json"), big, StandardCharsets.UTF_8);
        s = TestServer.start(lib);
        try {
            Map<String, Object> r = s.post("/api/stories/dated/addons/suggestion", map("name", "huge")).obj();
            c.check("#40 a set of suggestions over 60 MB is refused with a message, never handed back cut short",
                    Boolean.FALSE.equals(r.get("ok")) && String.valueOf(Py.truthy(r.get("error")) ? r.get("error") : "").contains("60 MB"));
        } finally {
            s.stop();
        }
    }
}
