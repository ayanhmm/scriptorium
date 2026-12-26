package scriptorium.restore;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static scriptorium.restore.RestoreKit.chapters;
import static scriptorium.restore.RestoreKit.filesOf;
import static scriptorium.restore.RestoreKit.names;
import static scriptorium.restore.RestoreKit.op;
import static scriptorium.restore.RestoreKit.pageMark;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: restore_repair. What a restore leaves when it fails, or when the program stops dead part way. A failure at each of
 * steps c (copying the backup in), d (keeping the current version) and e (the swap, moving out or in) leaves every story file
 * byte for byte as it was; a stop at each point is put right when the server next starts. SCRIPTORIUM_RESTORE_FAULT makes the
 * failure or the stop happen (running as any user, so no file permissions are needed).
 */
public final class RestoreRepairTest {
    private RestoreRepairTest() {}

    static final List<String> TEMPS = List.of(".restoring", ".restoring-old", ".restoring-done");
    static final String BACKUP = "data-20261101-090000";

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        try {
            failures(c, lib);
            stops(c, lib);
            notPutBack(c, lib);
            heldAndLinks(c, lib);
        } finally {
            AppFolder.delete(lib);
        }
    }

    /** A story kept in pieces, with one folder copy to restore (fewer chapters, another title). */
    static Path make(Path lib, String folder) throws IOException {
        Path path = lib.resolve(folder);
        writeLayout4(path, chapters("Now", 8));
        writeLayout4(path.resolve("backups").resolve(BACKUP), chapters("Earlier", 2));
        return path;
    }

    static boolean noTemps(Path path) { return !anyTemp(path); }

    private static boolean anyTemp(Path path) {
        for (String t : TEMPS) if (Files.exists(path.resolve(t), LinkOption.NOFOLLOW_LINKS)) return true;
        return false;
    }

    private static List<String> keptBefore(Path path) throws IOException {
        List<String> out = new ArrayList<>();
        for (String n : names(path.resolve("backups"))) if (n.contains("-before-restore")) out.add(n);
        return out;
    }

    private static Map<String, Object> restore(TestServer s, String folder) throws IOException { return op(s, folder, map("op", "restore", "name", BACKUP)); }

    private static void failures(Checks c, Path lib) throws Exception {
        String[][] fails = {{"stage", "step c, copying the backup in", "couldn"}, {"backup", "step d, keeping the current version", "kept"},
            {"out-1", "step e, moving the first file out", "swapped"}, {"out-3", "step e, moving the third file out", "swapped"},
            {"in-1", "step e, moving the first file in", "swapped"}, {"in-2", "step e, moving the second file in", "swapped"},
            {"lost", "the save turn lost before the swap", "turn"}};
        for (String[] f : fails) {
            String fault = f[0], where = f[1], word = f[2];
            Path path = make(lib, "f-" + fault);
            Map<String, String> before = filesOf(path);
            TestServer s = TestServer.start(lib, Map.of("SCRIPTORIUM_RESTORE_FAULT", fault));
            Map<String, Object> r = restore(s, "f-" + fault);
            s.stop();
            c.check("a failure at " + where + ": refused with the reason, every story file byte for byte the same, nothing temporary left",
                    Boolean.FALSE.equals(r.get("ok")) && RestoreTest.error(r).contains(word) && filesOf(path).equals(before) && noTemps(path), r);
            if (fault.equals("stage") || fault.equals("backup")) c.check("a failure at " + where + ": no copy of the current version was made", keptBefore(path).isEmpty());
        }
    }

    private static void stops(Checks c, Path lib) throws Exception {
        String[][] crashes = {{"crash-staged", "after copying the backup in"}, {"crash-out-1", "with the manifest written, nothing moved"},
            {"crash-out-3", "halfway through moving out"}, {"crash-in-1", "with everything moved out, nothing in"},
            {"crash-in-2", "halfway through moving in"}, {"crash-done", "just after the swap"}};
        Map<String, Map<String, String>> was = new LinkedHashMap<>();
        Map<String, Boolean> midway = new LinkedHashMap<>();
        for (String[] k : crashes) {   // each stops dead on a server of its own, then one start puts them all right
            String fault = k[0];
            Path path = make(lib, "c-" + fault);
            was.put(fault, filesOf(fault.equals("crash-done") ? path.resolve("backups").resolve(BACKUP) : path));
            crashed(lib, "c-" + fault, fault);
            midway.put(fault, anyTemp(path));
        }
        TestServer s = TestServer.start(lib);   // (the stopped restores' own save turns lapse first: the start waits for them)
        for (int i = 0; i < crashes.length - 1; i++) {
            String fault = crashes[i][0];
            Path path = lib.resolve("c-" + fault);
            c.check("stopped dead " + crashes[i][1] + ": the next start puts the story back byte for byte, and cleans up",
                    midway.get(fault) && filesOf(path).equals(was.get(fault)) && noTemps(path) && s.get("/story/c-" + fault).status() == 200);
        }
        Path path = lib.resolve("c-crash-done");
        c.check("stopped dead just after the swap: the next start finishes the restore (the backup's files, the card, the mark, no lost saves)",
                midway.get("crash-done") && filesOf(path).equals(was.get("crash-done")) && noTemps(path) && "Earlier".equals(asMap(loadJson(path.resolve("card.json"), map())).get("title"))
                        && marked(s, "c-crash-done") && RestoreTest.noneLost(s, "c-crash-done"));
        s.stop();
    }

    private static boolean marked(TestServer s, String folder) throws IOException {
        Object mark = pageMark(s, folder);
        return mark != null && !"".equals(mark);
    }

    /** A restore on a server that stops dead at that point (it never answers). */
    static void crashed(Path lib, String folder, String fault) throws IOException {
        TestServer s = TestServer.start(lib, Map.of("SCRIPTORIUM_RESTORE_FAULT", fault));
        try {
            restore(s, folder);
        } catch (IOException stopped) {
            // (the server stopped: no answer)
        }
        Kit.until(5, () -> !s.running());
        s.stop();
    }

    /** The swap fails and so does putting the story back: the answer must not say it was put back, and the next start does it. */
    private static void notPutBack(Checks c, Path lib) throws Exception {
        Path path = make(lib, "stuck");
        Map<String, String> before = filesOf(path);
        TestServer s = TestServer.start(lib, Map.of("SCRIPTORIUM_RESTORE_FAULT", "back"));
        Map<String, Object> r = restore(s, "stuck");
        s.stop();
        String error = RestoreTest.error(r);
        c.check("the swap and the putting back both fail: it says so, where the files are, and to start again",
                Boolean.FALSE.equals(r.get("ok")) && error.contains(".restoring-old") && error.contains("start it again") && !filesOf(path).equals(before), r);
        s = TestServer.start(lib);
        c.check("and the next start puts the story back byte for byte", filesOf(path).equals(before) && noTemps(path));
        s.stop();
    }

    /** The repair waits for a story whose save turn someone else holds, and never goes through a shortcut. */
    private static void heldAndLinks(Checks c, Path lib) throws Exception {
        Path path = make(lib, "held");
        Map<String, String> before = filesOf(path);
        crashed(lib, "held", "crash-out-3");
        writeJson(path.resolve(".saving"), map("token", "abc", "by", "Robin", "until", System.currentTimeMillis() + 600000, "at", "2026-12-24T10:00:00"));
        TestServer s = TestServer.start(lib);
        c.check("at start, a story whose save turn someone else holds is left as it is", Files.isDirectory(path.resolve(".restoring-old")) && !filesOf(path).equals(before));
        s.stop();
        Files.delete(path.resolve(".saving"));
        s = TestServer.start(lib);
        c.check("and put right at the next start once the turn is free", filesOf(path).equals(before) && noTemps(path));
        s.stop();
        path = make(lib, "linked");
        Path outside = lib.resolve("outside");
        Files.createDirectories(outside.resolve("data.json"));
        writeJson(outside.resolve("keep.json"), map("keep", true));
        Files.createSymbolicLink(path.resolve(".restoring-old"), outside);
        s = TestServer.start(lib);
        c.check("at start, a .restoring-old that is a shortcut is never followed: nothing it points at is touched",
                Files.isSymbolicLink(path.resolve(".restoring-old")) && map("keep", true).equals(loadJson(outside.resolve("keep.json"), null)) && Files.isDirectory(outside.resolve("data.json")));
        Map<String, Object> r = restore(s, "linked");
        c.check("and a restore of that story is refused", Boolean.FALSE.equals(r.get("ok")), r);
        s.stop();
    }
}
