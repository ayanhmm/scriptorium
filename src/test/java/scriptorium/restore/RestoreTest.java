package scriptorium.restore;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Py;
import testsupport.TestServer;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static scriptorium.restore.RestoreKit.chapters;
import static scriptorium.restore.RestoreKit.filesOf;
import static scriptorium.restore.RestoreKit.listed;
import static scriptorium.restore.RestoreKit.names;
import static scriptorium.restore.RestoreKit.op;
import static scriptorium.restore.RestoreKit.pageMark;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: restore. Settings ▸ Restore a previous version… on the server: the list of backups, restoring both kinds and coming back
 * through the -before-restore copy, shortcuts, the save turn, no lost saves afterwards; a second window that opened the story
 * before the restore and the oldest of 60 backups are in RestoreTest2. What a failure or a stop part way leaves: RestoreRepairTest.
 */
public final class RestoreTest {
    private RestoreTest() {}

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        try {
            main(c, lib);
            RestoreTest2.secondWindow(c, lib);
            RestoreTest2.oldestOf60(c, lib);
        } finally {
            AppFolder.delete(lib);
        }
    }

    private static void main(Checks c, Path lib) throws Exception {
        Path tale = lib.resolve("tale"), old = lib.resolve("old"), tb = tale.resolve("backups");
        writeLayout4(tale, chapters("Tale now", 8));
        writeLayout4(tb.resolve("data-20261101-090000"), chapters("Tale in November", 3));
        writeJson(tb.resolve("data-20261210-120000.json"), chapters("Tale whole, December", 5));
        writeLayout4(tb.resolve("data-20261205-080000-before-restore"), chapters("Tale before a restore", 4));
        writeJson(tb.resolve("data-20261215-100000.json"), map("version", 2L, "moments", List.of()));   // a format the app can't open
        Map<String, Object> index = chapters("x", 2);
        index.put("meta", map("title", "index", "layout", 3L));
        writeJson(tb.resolve("data-20261216-100000.json"), index);   // an index alone
        Files.createDirectories(tb.resolve("data-20261217-100000"));   // a folder copy with no data.json
        writeLayout4(tb.resolve("data-20261218-100000"), chapters("damaged", 2));
        Files.writeString(tb.resolve("data-20261218-100000").resolve("entries").resolve("episode--m1.json"), "{not json");
        writeLayout4(tb.resolve("data-notadate"), chapters("no date", 2));
        writeLayout4(tb.resolve("data-20261219-100000"), chapters("shortcut inside", 2));
        writeJson(tb.resolve("data-20260101-000000.json"), chapters("old-looking name", 1));
        Files.setLastModifiedTime(tb.resolve("data-20260101-000000.json"), FileTime.fromMillis(2_000_000_000_000L));   // changed last of all: still listed by its name's date
        Path ob = old.resolve("backups");
        writeJson(old.resolve("data.json"), chapters("Old layout now", 6));
        writeJson(ob.resolve("data-20261201-100000.json"), chapters("Old layout earlier", 2));
        writeLayout4(ob.resolve("data-20261202-100000"), chapters("Old as pieces", 7));
        Files.createSymbolicLink(tb.resolve("data-20261219-100000").resolve("index").resolve("elsewhere"), ob);
        TestServer s = TestServer.start(lib);
        Map<String, Map<String, Object>> got = listed(s, "tale");
        if (got == null) got = new java.util.LinkedHashMap<>();
        c.check("the list: the folder copies and whole-story files that can be opened, newest first by the dates in their names",
                new ArrayList<>(got.keySet()).equals(List.of("data-20261210-120000.json", "data-20261205-080000-before-restore", "data-20261101-090000", "data-20260101-000000.json")), got.keySet());
        Map<String, Object> b1 = asMap(got.get("data-20261101-090000")), b2 = asMap(got.get("data-20261210-120000.json"));
        c.check("each says its date, chapters, characters and words, and whether it was kept before a restore",
                "2026-11-01T09:00".equals(b1.get("date")) && Long.valueOf(3).equals(b1.get("chapters")) && Long.valueOf(8).equals(b1.get("characters")) && words(b1) > 0
                        && Long.valueOf(5).equals(b2.get("chapters")) && "file".equals(b2.get("kind")) && words(b2) > 0
                        && Boolean.TRUE.equals(asMap(got.get("data-20261205-080000-before-restore")).get("beforeRestore")) && Boolean.FALSE.equals(b1.get("beforeRestore")), got);
        boolean none = true;
        for (String n : List.of("data-20261215-100000.json", "data-20261216-100000.json", "data-20261217-100000", "data-20261218-100000", "data-notadate", "data-20261219-100000")) none &= !got.containsKey(n);
        c.check("left out: damaged, other formats, no data.json, no date in the name, a shortcut inside", none, got.keySet());
        Map<String, String> before = filesOf(tale);
        boolean refused = true;
        for (Object n : Py.list("../old/backups/data-20261201-100000.json", "data-20261219-100000", "data-20261215-100000.json", "/etc/passwd", "backups/data-20261101-090000", "", 5L, null)) {
            refused &= isRefused(op(s, "tale", map("op", "restore", "name", n)));
        }
        c.check("a name with a path, or not in the story's own list, is refused and nothing changes", refused && filesOf(tale).equals(before));
        Map<String, Object> r = op(s, "tale", map("op", "restore", "name", "data-20261101-090000"));
        c.check("with a shortcut anywhere in the backups folder, a restore is refused and nothing changes",
                Boolean.FALSE.equals(r.get("ok")) && error(r).contains("shortcut") && filesOf(tale).equals(before), r);
        AppFolder.delete(tb.resolve("data-20261219-100000"));
        Files.createSymbolicLink(tb.resolve("data-20261220-100000.json"), ob.resolve("data-20261201-100000.json"));
        Map<String, Map<String, Object>> now = listed(s, "tale");
        c.check("a backup that is itself a shortcut is not listed", now == null || !now.containsKey("data-20261220-100000.json"));
        c.check("and a restore of it is refused", Boolean.FALSE.equals(op(s, "tale", map("op", "restore", "name", "data-20261220-100000.json")).get("ok")) && filesOf(tale).equals(before));
        Files.delete(tb.resolve("data-20261220-100000.json"));
        Files.move(ob, lib.resolve("elsewhere"));
        Files.createSymbolicLink(ob, lib.resolve("elsewhere"));
        Map<String, Map<String, Object>> linked = listed(s, "old");
        c.check("a backups folder that is a shortcut: nothing listed, restore refused",
                linked != null && linked.isEmpty() && Boolean.FALSE.equals(op(s, "old", map("op", "restore", "name", "data-20261201-100000.json")).get("ok")), linked);
        Files.delete(ob);
        Files.move(lib.resolve("elsewhere"), ob);
        Map<String, Object> held = op(s, "tale", map("op", "begin", "paths", List.of(), "bases", map(), "writer", "Robin"));
        r = op(s, "tale", map("op", "restore", "name", "data-20261101-090000"));
        c.check("while someone holds the save turn, nothing is restored and it says who",
                Boolean.FALSE.equals(r.get("ok")) && "Robin".equals(asMap(r.get("busy")).get("by")) && filesOf(tale).equals(before), r);
        op(s, "tale", map("op", "end", "lock", held.get("lock")));
        Map<String, Object> e1 = loadJson(tale.resolve("entries").resolve("episode--m1.json"));
        e1.put("note", "saved");
        RestoreKit.save(s, "tale", tale, map("entries/episode--m1.json", e1));   // history to keep straight
        Object mark0 = pageMark(s, "tale");
        Map<String, String> was = filesOf(tale);
        r = op(s, "tale", map("op", "restore", "name", "data-20261101-090000", "writer", "Tester"));
        c.check("a folder copy is restored: the story's files are exactly the backup's", Boolean.TRUE.equals(r.get("ok")) && filesOf(tale).equals(filesOf(tb.resolve("data-20261101-090000"))), r);
        List<String> kept = new ArrayList<>();
        for (String n : names(tb)) if (n.endsWith("-before-restore") && !n.equals("data-20261205-080000-before-restore")) kept.add(n);
        Map<String, Map<String, Object>> after = listed(s, "tale");
        String first = after == null || after.isEmpty() ? "" : after.keySet().iterator().next();
        c.check("the version there before is kept as a -before-restore folder copy, listed first",
                kept.size() == 1 && filesOf(tb.resolve(kept.get(0))).equals(was) && first.equals(kept.get(0)), kept);
        boolean temps = false;
        for (String t : List.of(".restoring", ".restoring-old", ".restoring-done")) temps |= Files.exists(tale.resolve(t));
        c.check("no temporary folders are left", !temps);
        Map<String, Object> card = asMap(loadJson(tale.resolve("card.json"), map()));
        c.check("the card says the restored title and chapters", "Tale in November".equals(card.get("title")) && Long.valueOf(3).equals(card.get("chapters")), card);
        c.check("the next opening reports no lost saves", noneLost(s, "tale"));
        Object mark = pageMark(s, "tale");
        c.check("a page opened now gets a new restore mark", mark != null && !"".equals(mark) && !mark.equals(mark0), mark);
        r = op(s, "tale", map("op", "restore", "name", kept.isEmpty() ? "?" : kept.get(0)));
        c.check("going back through the -before-restore copy brings back the story byte for byte", Boolean.TRUE.equals(r.get("ok")) && filesOf(tale).equals(was), r);
        c.check("and still no lost saves", noneLost(s, "tale"));
        r = op(s, "tale", map("op", "restore", "name", "data-20261210-120000.json"));
        c.check("a whole-story file is restored as data.json alone, the pieces gone",
                Boolean.TRUE.equals(r.get("ok")) && new ArrayList<>(filesOf(tale).keySet()).equals(List.of("data.json"))
                        && "Tale whole, December".equals(asMap(asMap(loadJson(tale.resolve("data.json"), map())).get("meta")).get("title")), r);
        c.check("the story opens after it, with no lost saves", s.get("/story/tale/chart").status() == 200 && noneLost(s, "tale"));
        Map<String, Object> oNow = loadJson(old.resolve("data.json"));
        r = op(s, "old", map("op", "restore", "name", "data-20261202-100000"));
        List<String> wb = new ArrayList<>();
        for (String n : names(ob)) if (n.endsWith("-before-restore.json")) wb.add(n);
        c.check("an older layout's story is kept as one whole-story file, then a folder copy restored",
                Boolean.TRUE.equals(r.get("ok")) && wb.size() == 1 && loadJson(ob.resolve(wb.get(0))).equals(oNow)
                        && filesOf(old).equals(filesOf(ob.resolve("data-20261202-100000"))), wb);
        r = op(s, "old", map("op", "restore", "name", wb.isEmpty() ? "?" : wb.get(0)));
        c.check("coming back through it gives the whole story as it was",
                Boolean.TRUE.equals(r.get("ok")) && loadJson(old.resolve("data.json")).equals(oNow) && new ArrayList<>(filesOf(old).keySet()).equals(List.of("data.json")), r);
        s.stop();
    }

    private static long words(Map<String, Object> b) { return b.get("words") instanceof Number n ? n.longValue() : 0; }

    static String error(Map<String, Object> r) { return r.get("error") instanceof String e ? e : ""; }

    private static boolean isRefused(Map<String, Object> r) { return Boolean.FALSE.equals(r.get("ok")) && Py.truthy(r.get("error")); }

    /** The next opening's checks report no lost saves. */
    static boolean noneLost(TestServer s, String folder) throws java.io.IOException {
        return List.of().equals(op(s, folder, map("op", "checks")).get("lost"));
    }
}
