package scriptorium.draft;

import testsupport.Answer;
import testsupport.Checks;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import static scriptorium.draft.DraftKit.at;
import static scriptorium.draft.DraftKit.changed;
import static scriptorium.draft.DraftKit.filesOf;
import static scriptorium.draft.DraftKit.ids;
import static scriptorium.draft.DraftKit.is;
import static scriptorium.draft.DraftKit.isFalse;
import static scriptorium.draft.DraftKit.isTrue;
import static scriptorium.draft.DraftKit.load;
import static scriptorium.draft.DraftKit.parse;
import static scriptorium.draft.DraftKit.str;
import static scriptorium.draft.DraftKit.told;

/** Test group: drafts (its part on keeping them): what a page opening with a draft gets, a draft kept over a restart, taken over, and what is refused. */
final class DraftsKept {
    private DraftsKept() {}

    /** What a page needs when it opens with a draft, and after it saved or merged by itself. */
    static void forAPage(Checks c, TestServer s, Path lib) throws Exception {
        Tab t = new Tab(s, "seven");
        String m = "index/chapters.json";
        Map<String, Object> kept = new LinkedHashMap<>();
        Py.asMap(load(lib.resolve("seven").resolve(m))).forEach((k, v) -> { if (!k.startsWith("_")) kept.put(k, v); });
        String base = PyJson.dumps(kept);
        String one = base.replace("The harbour at dusk", "One"), two = base.replace("The harbour at dusk", "Two");
        t.act("step", "files", Py.map(m, one), "bases", Py.map(m, base));
        t.act("step", "files", Py.map(m, two), "bases", Py.map(m, base));
        t.act("undo");
        Map<String, Object> r = t.state().obj();
        List<Object> titles = new ArrayList<>();
        for (Object x : Py.asList(r.get("steps"))) titles.add(at(parse(at(x, m)), "moments", 0, "title"));
        c.check("a page that opens gets every step, the redone ones too", titles.equals(List.of("The harbour at dusk", "One", "Two")) && is(r.get("undo"), 1) && is(r.get("redo"), 1)
                && List.of().equals(r.get("stale")), titles);
        Tab o = new Tab(s, "seven", "Other");
        o.thing("PUT", "chapters/m2", "title", "By another");
        o.save();
        c.check("and is told which files someone else has changed since", List.of(m).equals(t.state().obj().get("stale")));
        Answer a = t.act("all", "steps", List.of(Py.map(m, base), Py.map(m, one)), "now", 1L, "bases", Py.map(m, one));
        List<String> log = Files.readAllLines(lib.resolve(".drafts").resolve("seven").resolve(t.id + ".log"), StandardCharsets.UTF_8);
        r = a.obj();
        c.check("the page's own copy can replace it, and its log begins again", a.status() == 200 && is(r.get("unsaved"), 0) && is(r.get("undo"), 1) && is(r.get("redo"), 0)
                && log.size() == 2 && t.state().status() == 200, r);
        c.check("(only story files are taken)", t.act("all", "steps", List.of(Py.map("../x.json", "{}")), "now", 0L, "bases", Map.of()).status() == 400 && t.act("all").status() == 400);
    }

    /** A draft is kept over a restart, even with its last line cut short. Answers the server started again. */
    static TestServer again(Checks c, TestServer s, Path lib) throws Exception {
        Tab t = new Tab(s, "four");
        t.thing("PUT", "chapters/m1", "title", "Kept");
        t.thing("PUT", "chapters/m1", "title", "Kept twice");
        Map<String, Object> before = t.act("undo").obj();
        s.stop();
        Files.writeString(lib.resolve(".drafts").resolve("four").resolve(t.id + ".log"), "\n{\"op\":\"step\",\"files\":{\"ind", StandardCharsets.UTF_8, StandardOpenOption.APPEND);   // (stopped in the middle of a line)
        s = t.s = TestServer.start(lib);
        Answer a = t.state();
        Map<String, Object> r = a.obj();
        c.check("a draft is still there after a restart, Undo and all", a.status() == 200 && counts(r).equals(counts(before)) && counts(before).equals(List.of(1L, 1L, 1L)), r);
        t.thing("PUT", "chapters/m1", "title", "After");
        s.stop();
        s = t.s = TestServer.start(lib);
        c.check("a last line cut short costs nothing that comes after it", is(t.state().obj().get("undo"), 2) && Py.truthy(t.save().get("ok"))
                && "After".equals(at(told(s, "/four/chapters"), "chapters", 0, "title")));
        return s;
    }

    private static List<Object> counts(Map<String, Object> r) { return Py.list(r.get("unsaved"), r.get("undo"), r.get("redo")); }

    /** A closed tab's edits, taken over by another: the same draft under a new id. */
    static void taken(Checks c, TestServer s) throws Exception {
        Tab t = new Tab(s, "four");
        t.thing("PUT", "chapters/m2", "title", "Left");
        t.thing("PUT", "chapters/m2", "title", "Left again");
        String old = t.id;
        Map<String, Object> was = t.state().obj();
        Answer a = t.act("take");
        Map<String, Object> r = a.obj();
        c.check("a draft can be taken over under a new id, whole", a.status() == 200 && !Objects.equals(r.get("id"), old) && Objects.equals(r.get("unsaved"), was.get("unsaved"))
                && Objects.equals(r.get("undo"), was.get("undo")), r);
        c.check("the old id is gone, for a tab that still had it", t.state().status() == 404 && t.act("take").status() == 404);
        t.id = str(r, "id");
        Map<String, Object> now = t.state().obj();
        c.check("the steps came along", Objects.equals(now.get("files"), was.get("files")) && Objects.equals(now.get("steps"), was.get("steps"))
                && ids(at(told(s, "/four/drafts"), "drafts")).equals(List.of(t.id)));
        c.check("thrown away, it is gone", t.act("discard").status() == 200 && List.of().equals(at(told(s, "/four/drafts"), "drafts")));
    }

    static void refusals(Checks c, TestServer s, Path lib) throws Exception {
        Tab t = new Tab(s, "five");
        Path five = lib.resolve("five");
        String at = "/api/stories/five/drafts/" + t.id;
        Map<String, String> before = filesOf(five);
        List<Integer> bad = List.of(t.act("step", "files", Py.map("../../x.json", "{}")).status(), t.act("step", "files", Py.map("data.json", "not JSON")).status(),
                t.act("step").status(), t.thing("PUT", "scenes/m1/none", "text", "x").status());
        c.check("a file outside the story, or that isn't one, is refused", bad.equals(List.of(400, 400, 400, 404)), bad);
        List<Integer> without = List.of(s.req("PUT", at + "/chapters/m1", Py.map("title", "x")).status(), s.req("DELETE", at + "/chapters/m1", Py.map(), Map.of("X-TL", "1"), false, null).status(),
                s.postNoCookie(at + "/save", Py.map()).status());
        c.check("nothing is changed without the page's header or the secret", without.equals(List.of(403, 403, 403)), without);
        List<Integer> bare = new ArrayList<>();
        for (String how : List.of("PUT", "DELETE")) bare.add(s.req(how, "/api/stories", Py.map("title", "x"), Map.of("X-TL", "1")).status());
        c.check("PUT and DELETE without a story change nothing", bare.equals(List.of(405, 405)), bare);
        c.check("a draft is found only by its own id, in its own story", s.get("/api/stories/four/drafts/" + t.id).status() == 404 && s.get("/api/stories/five/drafts/..%2Fx").status() == 404);
        t.thing("PUT", "chapters/m1", "title", "Late");
        Map<String, Object> held = s.post("/api/test/call/five", Py.map("op", "begin", "paths", List.of(), "bases", Map.of(), "writer", "Other")).obj();
        Map<String, Object> r = t.save();
        c.check("while someone else is saving, it is asked to wait", Py.truthy(held.get("lock")) && isFalse(r.get("ok")) && Py.truthy(r.get("busy")) && changed(before, five).isEmpty(), r);
        s.post("/api/test/call/five", Py.map("op", "unlock", "lock", held.get("lock")));
        c.check("and then saves", isTrue(t.save().get("ok")));
        Object names = at(s.get("/api/stories/five/backups").json(), "backups");
        t.thing("PUT", "chapters/m1", "title", "Before the restore");
        Map<String, Object> done = s.post("/api/test/call/five", Py.map("op", "restore", "name", at(names, 0, "name"), "writer", "Other")).obj();
        before = filesOf(five);
        c.check("a draft from before a restore can't save over it", isTrue(done.get("ok")) && isFalse(t.save().get("ok")) && changed(before, five).isEmpty() && t.state().status() == 404, done);
    }
}
