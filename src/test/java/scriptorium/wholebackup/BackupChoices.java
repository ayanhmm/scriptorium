package scriptorium.wholebackup;

import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static scriptorium.wholebackup.BackupKit.byFolder;
import static scriptorium.wholebackup.BackupKit.filesOf;
import static scriptorium.wholebackup.BackupKit.names;
import static scriptorium.wholebackup.BackupKit.readBack;
import static scriptorium.wholebackup.BackupKit.send;
import static scriptorium.wholebackup.BackupKit.without;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout4;

/** Part of test group: backup. Reading a backup back over the library it came from (replace, keep both, skip), and a stop part way at each point leaving nothing half done. */
final class BackupChoices {
    private BackupChoices() {}

    private static final Pattern SERVER = Pattern.compile("var SERVER = (\\{.*?\\});");

    /** The restore mark the page of a story is given (null when there is none). */
    private static Object pageMark(TestServer s, String folder) throws IOException {
        Matcher m = SERVER.matcher(s.get("/story/" + folder + "/chart").text());
        return m.find() ? Py.get(Json.object(m.group(1)), "restored", null) : null;
    }

    /** Reading the backup back over the library it came from: replace, keep both (the default), skip. */
    static void choices(Checks c, Path lib, Path home, byte[] data, Map<String, Map<String, String>> keep) throws Exception {
        writeLayout4(lib.resolve("tale"), story("Tale changed since"));
        AppFolder.delete(lib.resolve("tale/bodies"));
        Map<String, String> now = filesOf(lib.resolve("物語-ひとつ"));
        try (TestServer s = TestServer.start(lib, Map.of("HOME", home.toString()))) {
            Object mark0 = pageMark(s, "tale");
            BackupKit.Sent p = send(s, data);
            Map<String, Map<String, Object>> rows = byFolder(p.answer().get("stories"));
            c.check("the preview says which stories are already here", p.status() == 200 && rows.values().stream().allMatch(x -> Py.truthy(x.get("exists"))), rows);
            Map<String, Map<String, Object>> done = byFolder(readBack(s, p.answer().get("token"), Py.map("tale", "replace", "物語-ひとつ", "skip"), false).get("stories"));
            Map<String, String> back = filesOf(lib.resolve("tale"), "backups", "versions");
            back.remove(".restored");
            c.check("replace puts the backup's story in its place", "replaced".equals(Py.get(done.get("tale"), "done", null)) && back.equals(without(keep.get("tale"), "backups/", "versions/")), done.get("tale"));
            List<String> backups = names(lib.resolve("tale/backups"));
            List<String> kept = backups == null ? List.of() : backups.stream().filter(n -> n.endsWith("-before-restore")).toList();
            c.check("replace keeps the story that was here first, as Restore does", kept.size() == 1
                    && "Tale changed since".equals(Py.get(loadJson(lib.resolve("tale/backups").resolve(kept.get(0)).resolve("data.json")).get("meta"), "title", null))
                    && Files.isDirectory(lib.resolve("tale/backups/data-20261101-090000")), kept);
            // (on Windows the story goes to the real Recycle Bin, not home/.Trash: as Kit.inTrash)
            List<String> trash = names(home.resolve(".Trash"));
            c.check("the story that was replaced is in the Trash too", Kit.ON_WINDOWS || trash != null && trash.stream().anyMatch(n -> n.startsWith("tale")), trash);
            Object mark = pageMark(s, "tale");
            c.check("a page that opened the story before may not save over the one read back", mark != null && !"".equals(mark) && !Objects.equals(mark, mark0), mark);
            c.check("keep both (the default) adds it beside under a name of its own", "added".equals(Py.get(done.get("café-crème"), "done", null))
                    && "café-crème-from-backup".equals(Py.get(done.get("café-crème"), "as", null)) && filesOf(lib.resolve("café-crème-from-backup")).equals(keep.get("café-crème")), done.get("café-crème"));
            c.check("skip leaves the story here as it is", "skipped".equals(Py.get(done.get("物語-ひとつ"), "done", null)) && filesOf(lib.resolve("物語-ひとつ")).equals(now), done.get("物語-ひとつ"));
        }
    }

    /** A fault: the server stops itself at that point (SCRIPTORIUM_BACKUP_FAULT); the request it was answering gets no answer. */
    private static void crash(TestServer s, String path, Map<String, Object> body) throws InterruptedException {
        try {
            s.post(path, body);
        } catch (IOException stopped) {
            // (the program was killed part way)
        }
        s.process().waitFor(20, TimeUnit.SECONDS);
        s.close();
    }

    private static Map<String, String> env(Path home, String fault) { return fault == null ? Map.of("HOME", home.toString()) : Map.of("HOME", home.toString(), "SCRIPTORIUM_BACKUP_FAULT", fault); }

    /** A stop part way (the program killed) leaves nothing half done: SCRIPTORIUM_BACKUP_FAULT. */
    static void stops(Checks c, Path home, byte[] data, Map<String, Map<String, String>> keep) throws Exception {
        Path lib = AppFolder.scratch(), fresh = AppFolder.scratch();
        try {
            writeLayout4(lib.resolve("one"), story("One"));
            writeLayout4(lib.resolve("two"), story("Two"));
            crash(TestServer.start(lib, env(home, "crash-make")), "/api/backup/make", Py.map());
            List<String> made = names(lib.resolve(".settings/backups"));
            c.check("a backup stopped part way is never given a backup's name", made != null && made.stream().noneMatch(n -> n.endsWith(".zip")), made);
            TestServer s = TestServer.start(lib, env(home, null));   // (what was left is cleared as it starts)
            c.check("what was left of it is cleared at the next start", List.of().equals(names(lib.resolve(".settings/backups"))), names(lib.resolve(".settings/backups")));
            s.close();
            s = TestServer.start(fresh, env(home, "crash-staged-2"));
            crash(s, "/api/backup/read", Py.map("token", send(s, data).answer().get("token")));
            s = TestServer.start(fresh, env(home, null));   // (repaired as it starts)
            List<String> there = names(fresh).stream().filter(n -> !n.startsWith(".")).toList();
            c.check("a read stopped part way: the stories already in are whole, the one half read is gone", there.size() == 1
                    && filesOf(fresh.resolve(there.get(0))).equals(keep.get(there.get(0))) && !Files.exists(fresh.resolve(".reading-backup")), there);
            s.close();
            writeLayout4(fresh.resolve("tale"), story("Tale here"));
            Map<String, String> before = filesOf(fresh.resolve("tale"));
            before.remove("card.json");
            s = TestServer.start(fresh, env(home, "crash-aside"));
            crash(s, "/api/backup/read", Py.map("token", send(s, data).answer().get("token"), "choices", Py.map("tale", "replace")));
            c.check("(the stop came with the story here moved aside)", !Files.exists(fresh.resolve("tale")));
            s = TestServer.start(fresh, env(home, null));
            Map<String, String> after = filesOf(fresh.resolve("tale"), "backups");
            after.remove("card.json");
            c.check("a replace stopped part way: the story here comes back at the next start, its words unchanged", after.equals(without(before, "backups/"))
                    && !Files.exists(fresh.resolve(".reading-backup")), after.keySet());
            s.close();
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(fresh);
        }
    }
}
