package scriptorium.saving;

import testsupport.Answer;
import testsupport.Checks;
import testsupport.PyJson;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static scriptorium.restore.RestoreKit.filesOf;
import static scriptorium.restore.RestoreKit.names;
import static scriptorium.saving.Tab.changed;
import static scriptorium.saving.Tab.load;
import static scriptorium.saving.Tab.plain;
import static scriptorium.saving.Tab.told;
import static scriptorium.saving.WindowTest.CHAPTERS;
import static scriptorium.saving.WindowTest.stamps;
import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.with;
import static testsupport.StoryFixtures.writeJson;

/** Test group: window (its second part). Pages opened before something big happened to the story, and the addresses a window asks. */
final class WindowTest2 {
    private WindowTest2() {}

    /** Pages opened before something big happened to the story. */
    static void openedBefore(Checks c, TestServer s, Path lib) throws Exception {
        Tab late = new Tab(s, "three");   // (three is still one file)
        Tab o = new Tab(s, "three", "Priya");
        o.thing("POST", "characters", "name", "Zed");
        o.save();
        late.thing("PUT", "chapters/m1", "title", "Late");
        Map<String, Object> r = late.save("merge", false, "fresh", true);
        Map<String, Object> conflicts = asMap(r.get("conflicts"));
        c.check("a page that opened a story while it was one file is told every file once it is in pieces",
                conflicts.containsKey(CHAPTERS) && String.valueOf(asMap(conflicts.get("index/cast.json")).get("text")).contains("Zed"), conflicts.keySet());
        Path four = lib.resolve("four");
        Tab x = new Tab(s, "four", "Priya");
        x.thing("PUT", "chapters/m1", "title", "Saved");
        x.save();
        Object name = asMap(asList(told(s, "/four/backups").get("backups")).get(0)).get("name");
        Answer a = s.post("/api/stories/four/backups/" + name + "/restore", map("writer", "Priya"));
        c.check("a backup is restored at its own address",
                a.status() == 200 && map("ok", true).equals(a.obj()) && !"Saved".equals(asMap(asList(told(s, "/four/chapters").get("chapters")).get(0)).get("title")), a.text());
        Map<String, String> before = filesOf(four);
        Map<String, Object> mine = plain(load(four.resolve(CHAPTERS)));
        String base = PyJson.dumps(mine);
        asMap(asList(mine.get("moments")).get(0)).put("title", "From the old window");
        // the mark its page was opened with: none, when it was opened before the restore; not given: opened now
        for (boolean saves : List.of(false, true)) {
            Object id = s.post("/api/stories/four/drafts", saves ? map("by", "Tester") : map("by", "Tester", "restored", "")).obj().get("id");
            s.post("/api/stories/four/drafts/" + id + "/step", map("files", map(CHAPTERS, PyJson.dumps(mine)), "bases", map(CHAPTERS, base)));
            r = s.post("/api/stories/four/drafts/" + id + "/save", map("by", "Tester", "merge", false)).obj();
            c.check(saves ? "a window opened after a restore saves" : "a window opened before a restore can't save over it, even with a draft it began afterwards",
                    Boolean.valueOf(saves).equals(r.get("ok")) && !changed(before, four).isEmpty() == saves, r);
        }
    }

    /** The addresses of a story's files, its lost saves and the people who have it open. */
    static void addresses(Checks c, TestServer s, Path lib) throws Exception {
        Path one = lib.resolve("one");
        String at = "/api/stories/one";
        Answer fa = s.get(at + "/files/" + CHAPTERS);
        Map<String, Object> f = fa.obj();
        c.check("a file of the story is read at its own address: words, stamp, fingerprint",
                fa.status() == 200 && Boolean.TRUE.equals(f.get("ok")) && f.get("text") instanceof String t && load(one.resolve(CHAPTERS)).equals(scriptorium.util.Json.object(t))
                        && java.util.Objects.equals(f.get("stamp"), stamps(s, "one", CHAPTERS).get(CHAPTERS)) && f.get("fp") instanceof String fp && fp.length() == 16, f);
        Map<String, Object> nobody = get(s, at + "/files/entries/char--Nobody.json");
        c.check("one that isn't there has no words; one outside the story is refused",
                nobody.containsKey("text") && nobody.get("text") == null && Boolean.FALSE.equals(get(s, at + "/files/..%2Ftwo%2Fdata.json").get("ok"))
                        && Boolean.FALSE.equals(get(s, at + "/files/backups/x.json").get("ok")), nobody);
        writeJson(one.resolve("index").resolve("chapters (Priya's conflicted copy 2026-12-25).json"), with(load(one.resolve(CHAPTERS)), "arcs", List.of()));
        Map<String, Object> lost = get(s, at + "/lost");
        List<Object> copies = asList(lost.get("copies"));
        Object nameO = copies.isEmpty() ? "" : asMap(copies.get(0)).getOrDefault("copy", "");
        String name = String.valueOf(nameO);
        String copy = "/lost/" + name.replace("/", "%2F").replace(" ", "%20");
        c.check("copies a syncing service left are listed, read, and let go of",
                !name.isEmpty() && List.of().equals(lost.get("lost")) && List.of().equals(asMap(textOf(get(s, at + copy))).get("arcs"))
                        && map("ok", true).equals(s.req("DELETE", at + copy, "", Map.of("X-TL", "1")).obj()) && List.of().equals(get(s, at + "/lost").get("copies")), lost);
        c.check("(let go of only with the page's header)", s.req("DELETE", at + "/lost/x").status() == 403);
        Map<String, Object> me = map("id", "abcd1234abcd1234", "name", "Sam");
        s.post(at + "/people", map("me", me));
        Map<String, Object> second = s.post(at + "/people", map("me", with(with(me, "id", "1234abcd1234abcd"), "name", "Priya"))).obj();
        int sams = 0;
        for (Object p : asList(second.get("people"))) if ("Sam".equals(asMap(p).get("name"))) sams++;
        c.check("who else has the story open is told, and a window that closes is gone from the list",
                sams == 1 && Boolean.TRUE.equals(s.post(at + "/people", map("me", me, "leave", true)).obj().get("ok")) && names(one.resolve(".presence")).equals(List.of("1234abcd1234abcd.json")), second);
        List<Integer> gone = new ArrayList<>();
        for (String p : List.of("/api/call/one", "/api/versions/one", "/api/version/one", "/api/library")) gone.add(s.post(p, map("op", "read", "path", CHAPTERS, "paths", List.of())).status());
        c.check("the old addresses are gone", gone.equals(List.of(404, 404, 404, 404)), gone);
        List<Integer> missing = List.of(s.get(at + "/nonsense").status(), s.post(at + "/lost", map()).status(), s.post(at + "/addons/nonsense", map()).status(),
                s.get("/api/stories/nope/files/data.json").status());
        c.check("what isn't there is not found", missing.equals(List.of(404, 404, 404, 404)), missing);
    }

    private static Map<String, Object> get(TestServer s, String path) throws IOException { return s.get(path).obj(); }

    /** The JSON in a file answer's text. */
    private static Object textOf(Map<String, Object> f) { return f.get("text") instanceof String t ? scriptorium.util.Json.object(t) : null; }
}
