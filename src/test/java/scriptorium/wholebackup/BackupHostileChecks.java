package scriptorium.wholebackup;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Py;
import testsupport.TestServer;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

import static scriptorium.wholebackup.BackupKit.GOOD;
import static scriptorium.wholebackup.BackupKit.byFolder;
import static scriptorium.wholebackup.BackupKit.filesOf;
import static scriptorium.wholebackup.BackupKit.names;
import static scriptorium.wholebackup.BackupKit.readBack;
import static scriptorium.wholebackup.BackupKit.send;
import static scriptorium.wholebackup.HandZip.file;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout4;

/** Part of test group: backup. A zip that is hostile is refused whole, before anything is unpacked, and nothing changes; a damaged story is named and the others are still read back. */
final class BackupHostileChecks {
    private BackupHostileChecks() {}

    /** Each hostile zip, and the words its refusal must hold. */
    private record Case(List<HandZip.Entry> entries, String reason) {}

    private static Map<String, Case> cases() {
        Map<String, Case> m = new LinkedHashMap<>();
        HandZip.Entry good = file("stories/a/data.json", GOOD);
        m.put("a path that leaves its folder (../)", new Case(List.of(good, file("stories/a/../../evil.json", "{}")), "leaves its folder"));
        m.put("a path that climbs out of the stories", new Case(List.of(file("stories/../evil/data.json", GOOD)), "leaves its folder"));
        m.put("an absolute path", new Case(List.of(file("/stories/a/data.json", GOOD)), "absolute path"));
        m.put("a Windows absolute path", new Case(List.of(file("C:/stories/a/data.json", GOOD)), "absolute path"));
        m.put("a Windows-style path", new Case(List.of(file("stories\\a\\data.json", GOOD)), "Windows-style path"));
        m.put("a symbolic link", new Case(List.of(good, HandZip.link("stories/a/index/chapters.json", "/etc/passwd")), "symbolic link"));
        m.put("a name Windows keeps for a device", new Case(List.of(good, file("stories/a/entries/con.json", "{}")), "Windows can't use"));
        m.put("a name with a character Windows refuses", new Case(List.of(good, file("stories/a/entries/x:y.json", "{}")), "Windows can't use"));
        m.put("a name ending in a dot", new Case(List.of(file("stories/a./data.json", GOOD)), "Windows can't use"));
        m.put("two names that differ only by case", new Case(List.of(good, file("stories/a/DATA.json", GOOD)), "capital letters"));
        m.put("two stories whose folders differ only by case", new Case(List.of(file("stories/Tale/data.json", GOOD), file("stories/tale/data.json", GOOD)), "capital letters"));
        m.put("the same name twice", new Case(List.of(good, good), "capital letters"));
        m.put("a file outside stories/ and the settings", new Case(List.of(good, file("run.sh", "rm -rf ~")), "outside stories/"));
        m.put("a settings file it doesn't know", new Case(List.of(file("settings/secret.txt", "x")), "settings file"));
        m.put("a zip bomb (packed far too tightly)", new Case(List.of(good, file("stories/a/images/big.png", new byte[40 << 20])), "zip bomb"));
        return m;
    }

    static void hostile(Checks c) throws Exception {
        Path lib = AppFolder.scratch(), home = AppFolder.scratch();
        Files.createDirectories(home.resolve(".Trash"));
        writeLayout4(lib.resolve("tale"), story("Tale"));
        Map<String, String> before = filesOf(lib);
        try (TestServer s = TestServer.start(lib, Map.of("HOME", home.toString()))) {
            for (Map.Entry<String, Case> k : cases().entrySet()) {
                BackupKit.Sent r = send(s, HandZip.zipOf(k.getValue().entries()));
                c.check("refused: " + k.getKey(), r.status() == 400 && Boolean.FALSE.equals(r.answer().get("ok")) && r.error().contains("can't be read back") && r.error().contains(k.getValue().reason()), r);
            }
            byte[] bomb = BackupKit.lyingSizes(HandZip.zipOf(List.of(file("stories/a/data.json", GOOD), file("stories/a/entries/e.json", "x".repeat(300000)))), "stories/a/entries/e.json", 100);
            BackupKit.Sent r = send(s, bomb);
            c.check("refused: a file that unpacks to more than its list says", r.status() == 400 && r.error().contains("more than its list says"), r);
            r = send(s, HandZip.zipOf(List.of(file("stories/a/data.json", GOOD)), false));
            c.check("refused: a zip that isn't a Scriptorium backup", r.status() == 400 && r.error().contains("isn't a Scriptorium backup"), r);
            byte[] noise = new byte[200];
            new Random().nextBytes(noise);
            byte[] start = "PK\u0003\u0004 not really a zip".getBytes(StandardCharsets.ISO_8859_1), fake = new byte[start.length + noise.length];
            System.arraycopy(start, 0, fake, 0, start.length);
            System.arraycopy(noise, 0, fake, start.length, noise.length);
            r = send(s, fake);
            c.check("refused: a file that isn't a zip", r.status() == 400 && Boolean.FALSE.equals(r.answer().get("ok")), r);
            r = send(s, new byte[0]);
            c.check("refused: nothing sent", r.status() == 400 && Boolean.FALSE.equals(r.answer().get("ok")), r);
            var t = s.post("/api/backup/read", Py.map("token", "../../tale", "choices", new LinkedHashMap<>()));
            c.check("refused: a token that isn't one", t.status() == 400 && Boolean.FALSE.equals(t.obj().get("ok")), t.text());
            List<String> waiting = names(lib.resolve(".settings/backup-incoming"));
            c.check("nothing changed after any of them, and nothing is left waiting", filesOf(lib, ".settings").equals(BackupKit.without(before, ".settings/"))
                    && waiting != null && waiting.isEmpty() && !Files.exists(lib.resolve("evil.json")) && !Files.exists(lib.resolve("../evil")), waiting);
            c.check("(a ratio check, not just size: the bomb is small in the zip)", HandZip.zlibSize(new byte[40 << 20]) < (1 << 20));
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(home);
        }
    }

    static void damagedStory(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        byte[] data = BackupKit.damaged(HandZip.storedZip(List.of(file("stories/good/data.json", GOOD), file("stories/hurt/data.json", GOOD),
                file("stories/hurt/entries/e.json", "{\"a\": \"some words here\"}"), file("stories/nodata/entries/e.json", "{}"))), "stories/hurt/entries/e.json");
        try (TestServer s = TestServer.start(lib)) {
            BackupKit.Sent p = send(s, data);
            Map<String, Map<String, Object>> rows = byFolder(p.answer().get("stories"));
            c.check("a damaged story is named in the preview, the others are not", p.status() == 200 && damage(rows, "hurt").contains("entries/e.json")
                    && "".equals(Py.get(rows.get("good"), "damaged", null)) && damage(rows, "nodata").contains("data.json"), rows);
            Map<String, Object> done = new LinkedHashMap<>();
            for (Object x : Py.asList(readBack(s, p.answer().get("token")).get("stories"))) done.put(String.valueOf(Py.get(x, "folder", "")), Py.get(x, "done", null));
            c.check("the others are still read back; the damaged one is not", done.equals(Map.of("good", "added", "hurt", "damaged", "nodata", "damaged"))
                    && Files.isRegularFile(lib.resolve("good/data.json")) && !Files.exists(lib.resolve("hurt")), done);
        } finally {
            AppFolder.delete(lib);
        }
    }

    private static String damage(Map<String, Map<String, Object>> rows, String folder) {
        return Py.get(rows.get(folder), "damaged", "") instanceof String d ? d : "";
    }
}
