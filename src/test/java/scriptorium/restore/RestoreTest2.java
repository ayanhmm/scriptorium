package scriptorium.restore;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.TestServer;

import java.nio.file.Files;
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
import static testsupport.Py.map;
import static testsupport.StoryFixtures.diskStamp;
import static testsupport.StoryFixtures.with;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/** Test group: restore (its second part). A window that opened the story before a restore, and the oldest of 60 backups. */
final class RestoreTest2 {
    private RestoreTest2() {}

    /** A window that opened the story before a restore may not save over the restored story, nor mix its pieces into it. */
    static void secondWindow(Checks c, Path lib) throws Exception {
        writeLayout4(lib.resolve("w4"), chapters("Pieces now", 8));
        writeLayout4(lib.resolve("w4").resolve("backups").resolve("data-20261101-090000"), chapters("Pieces earlier", 2));
        writeJson(lib.resolve("w1").resolve("data.json"), chapters("Whole now", 8));
        writeJson(lib.resolve("w1").resolve("backups").resolve("data-20261101-090000.json"), chapters("Whole earlier", 2));
        TestServer s = TestServer.start(lib);
        for (String[] fk : List.of(new String[] {"w4", "folder copy"}, new String[] {"w1", "whole-story file"})) {
            String f = fk[0], kind = fk[1];
            Path path = lib.resolve(f);
            Object mark = pageMark(s, f);
            Map<String, Object> stamps = new LinkedHashMap<>();
            for (String rel : filesOf(path).keySet()) stamps.put(rel, diskStamp(path, rel));
            c.check(kind + ": restored", Boolean.TRUE.equals(op(s, f, map("op", "restore", "name", names(path.resolve("backups")).get(0))).get("ok")));
            Map<String, String> after = filesOf(path);
            List<String> paths = f.equals("w4") ? List.of("data.json", "index/chapters.json") : List.of("data.json");
            Map<String, Object> bases = new LinkedHashMap<>();
            for (String p : paths) bases.put(p, stamps.get(p));
            Map<String, Object> begin = map("op", "begin", "paths", new ArrayList<Object>(paths), "bases", bases, "writer", "Other window", "restored", mark,
                    "fresh", f.equals("w1"), "migrate", f.equals("w1"));
            Map<String, Object> r = op(s, f, begin);
            c.check(kind + ": a window opened before is refused, with no merge offered and nothing written",
                    Boolean.FALSE.equals(r.get("ok")) && Boolean.TRUE.equals(r.get("restored")) && !r.containsKey("conflicts") && RestoreTest.error(r).contains("Export a Copy") && filesOf(path).equals(after), r);
            r = op(s, f, with(begin, "restored", null));
            c.check(kind + ": a save that sends no mark at all is refused too", Boolean.FALSE.equals(r.get("ok")) && Boolean.TRUE.equals(r.get("restored")) && filesOf(path).equals(after), r);
            Map<String, Object> now = new LinkedHashMap<>();
            for (String p : paths) now.put(p, diskStamp(path, p));
            Map<String, Object> held = op(s, f, with(with(with(with(begin, "restored", pageMark(s, f)), "bases", now), "fresh", false), "migrate", false));
            c.check(kind + ": the refused saves let the turn go, and a window opened after the restore saves as usual", Boolean.TRUE.equals(held.get("ok")), held);
            op(s, f, map("op", "end", "lock", held.get("lock")));
        }
        s.stop();
    }

    /** The oldest of 60 folder copies: keeping the version there now trims it away, so it must be copied first. */
    static void oldestOf60(Checks c, Path lib) throws Exception {
        Path path = lib.resolve("sixty"), backups = path.resolve("backups"), oldest = backups.resolve("data-20260101-000000");
        writeLayout4(path, chapters("Sixty now", 8));
        writeLayout4(oldest, chapters("The oldest", 1));
        for (int i = 1; i < 60; i++) AppFolder.copy(oldest, backups.resolve(String.format("data-20260102-%06d", i)));
        TestServer s = TestServer.start(lib);
        Map<String, String> want = filesOf(oldest);
        Map<String, Object> r = op(s, "sixty", map("op", "restore", "name", "data-20260101-000000"));
        List<String> folders = new ArrayList<>();
        for (String n : names(backups)) if (Files.isDirectory(backups.resolve(n))) folders.add(n);
        c.check("restoring the oldest of 60 backups works, though keeping the current version trims it away",
                Boolean.TRUE.equals(r.get("ok")) && filesOf(path).equals(want) && !folders.contains("data-20260101-000000") && folders.size() == 60, r);
        s.stop();
    }
}
