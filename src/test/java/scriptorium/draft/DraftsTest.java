package scriptorium.draft;

import testsupport.AppFolder;
import testsupport.Answer;
import testsupport.Checks;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

import static scriptorium.draft.DraftKit.at;
import static scriptorium.draft.DraftKit.changed;
import static scriptorium.draft.DraftKit.emptyMap;
import static scriptorium.draft.DraftKit.filesOf;
import static scriptorium.draft.DraftKit.in;
import static scriptorium.draft.DraftKit.is;
import static scriptorium.draft.DraftKit.isFalse;
import static scriptorium.draft.DraftKit.isTrue;
import static scriptorium.draft.DraftKit.load;
import static scriptorium.draft.DraftKit.parse;
import static scriptorium.draft.DraftKit.set;
import static scriptorium.draft.DraftKit.str;
import static scriptorium.draft.DraftKit.textOf;
import static scriptorium.draft.DraftKit.told;
import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout3;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: drafts. Changing a story through the server, /api/stories/&lt;story&gt;/drafts/… . Edits wait in a draft (Undo included)
 * and only a save changes the story: the files that changed and no others, someone else's changes merged in, what both changed asked.
 * The rest of the group is in DraftsChanges and DraftsKept.
 */
public final class DraftsTest {
    private DraftsTest() {}

    private static void rich(Map<String, Object> d) {
        Map<String, Object> meta = Py.asMap(d.get("meta"));
        meta.put("title", "Drafted");
        meta.put("id", "story0001");
        Py.asMap(at(d, "details", "episode:m1", "scenes", "plot", 0)).put("text", "First line\nSecond line\nThird line");
    }

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        Map<String, Object> d = story(null, DraftsTest::rich);
        for (String f : List.of("one", "two", "three", "four", "five", "six", "seven")) writeLayout4(lib.resolve(f), d);
        writeLayout3(lib.resolve("older"), d);
        TestServer s = TestServer.start(lib);
        try {
            steps(c, s, lib);
            others(c, s, lib);
            DraftsChanges.things(c, s, lib, d);
            DraftsChanges.chapters(c, s, d);
            DraftsKept.forAPage(c, s, lib);
            s = DraftsKept.again(c, s, lib);
            DraftsKept.taken(c, s);
            DraftsKept.refusals(c, s, lib);
        } finally {
            s.stop();
            AppFolder.delete(lib);
        }
    }

    static void steps(Checks c, TestServer s, Path lib) throws Exception {
        Path one = lib.resolve("one");
        String m1 = "bodies/" + detailFile("episode:m1");
        Map<String, String> before = filesOf(one);
        Tab t = new Tab(s, "one");
        Object body = load(one.resolve(m1));
        String base = PyJson.dumps(body);
        String sc = Py.asMap(at(body, "scenes", "plot")).keySet().iterator().next();
        Map<String, Object> o = t.opened.obj();
        c.check("a new draft has nothing in it", t.opened.status() == 200 && is(o.get("unsaved"), 0) && is(o.get("undo"), 0));
        Answer a = null;
        for (String n : List.of("one", "two")) {
            Py.asMap(at(body, "scenes", "plot")).put(sc, "Changed " + n);
            a = t.act("step", "files", Py.map(m1, PyJson.dumps(body)), "bases", Py.map(m1, base));
        }
        Map<String, Object> r = a.obj();
        c.check("each step can be undone", a.status() == 200 && is(r.get("unsaved"), 1) && is(r.get("undo"), 2) && is(r.get("redo"), 0), r);
        c.check("steps change nothing in the story", filesOf(one).equals(before));
        r = t.act("undo").obj();
        c.check("undo answers the files that are different now", "Changed one".equals(at(parse(at(r, "files", m1)), "scenes", "plot", sc)) && is(r.get("undo"), 1) && is(r.get("redo"), 1));
        r = t.act("undo").obj();
        c.check("undone to the start, nothing is unsaved", is(r.get("unsaved"), 0) && emptyMap(t.act("undo").obj().get("files")));
        t.act("redo");
        r = t.act("redo").obj();
        c.check("redo brings it back", "Changed two".equals(at(parse(at(r, "files", m1)), "scenes", "plot", sc)));
        c.check("what is unsaved is told, with what it was built on", set(at(t.state().json(), "files")).equals(Set.of(m1)) && set(at(t.state().json(), "bases")).equals(Set.of(m1)));
        List<Object> drafts = Py.asList(at(s.get("/api/stories/one/drafts").json(), "drafts"));
        c.check("and is listed, for a tab that was closed", drafts.size() == 1 && Objects.equals(at(drafts, 0, "id"), t.id) && "Tester".equals(at(drafts, 0, "by")) && is(at(drafts, 0, "files"), 1), drafts);
        r = t.save();
        String entry = "entries/" + detailFile("episode:m1");
        c.check("a save writes the files that changed and no others", isTrue(r.get("ok")) && set(r.get("files")).equals(Set.of(m1, entry)) && changed(before, one).equals(Set.of(m1, entry)), r.get("files"));
        Object now = load(one.resolve(m1)), scene = null;
        for (Object x : Py.asList(at(load(one.resolve(entry)), "scenes", "plot"))) {
            if (sc.equals(at(x, "id"))) {
                scene = x;
                break;
            }
        }
        String parent = str(now, "_parent");
        c.check("the saved file says who, when and what it came from", "Tester".equals(at(now, "_by")) && Py.truthy(at(now, "_at")) && parent != null && parent.length() == 16 && "Changed two".equals(textOf(one, "m1", sc)));
        c.check("the scene's count and preview follow its text", is(at(scene, "words"), 2) && "Changed two".equals(at(scene, "preview")), scene);
        c.check("the first save of a sitting keeps a backup, the next doesn't", Py.truthy(r.get("backedUp")));
        c.check("after a save nothing is unsaved, and Undo still works", is(r.get("unsaved"), 0) && is(r.get("undo"), 2) && is(t.act("undo").obj().get("unsaved"), 1));
        r = t.save();
        c.check("an undone change is saved like any other", isTrue(r.get("ok")) && !Py.truthy(r.get("backedUp")) && "Changed one".equals(textOf(one, "m1", sc)));
        before = filesOf(one);
        c.check("a save with nothing changed writes nothing", emptyMap(t.save().get("files")) && changed(before, one).isEmpty());
        t.thing("PUT", "chapters/m1", "title", "Thrown away");
        c.check("a draft thrown away is gone, and the story is as it was", Py.truthy(t.act("discard").obj().get("ok")) && t.state().status() == 404 && changed(before, one).isEmpty());
    }

    static void others(Checks c, TestServer s, Path lib) throws Exception {
        Path two = lib.resolve("two");
        Tab a = new Tab(s, "two", "Ann"), b = new Tab(s, "two", "Ben");
        Object scene = at(told(s, "/two/scenes"), "scenes", 0);
        String chapter = str(scene, "chapter"), id = str(scene, "id"), at = "scenes/" + chapter + "/" + id;
        a.thing("PUT", at, "text", "First line, by Ann\nSecond line\nThird line");
        b.thing("PUT", at, "text", "First line\nSecond line\nThird line, by Ben");
        b.thing("PUT", "chapters/m2", "title", "By Ben");
        Map<String, Object> ra = a.save(), rb = b.save();
        c.check("two tabs that changed different lines are merged", Py.truthy(ra.get("ok")) && Py.truthy(rb.get("ok")) && "First line, by Ann\nSecond line\nThird line, by Ben".equals(textOf(two, chapter, id)), textOf(two, chapter, id));
        String m = "bodies/" + detailFile("episode:" + chapter);
        c.check("and the second is told what came from the first", List.of("Ann").equals(rb.get("from")) && in(m, rb.get("changed")), rb);
        b.act("undo");
        b.act("undo");
        b.save();
        c.check("undo then takes back only this tab's own change", "First line, by Ann\nSecond line\nThird line".equals(textOf(two, chapter, id)));
        a.thing("PUT", at, "text", "Ann's\nSecond line\nThird line");
        a.save();
        b.thing("PUT", at, "text", "Ann's\nSecond line\nThird line");
        b.save();
        a.thing("PUT", at, "text", "Ann's\nSecond line, mine\nThird line");
        b.thing("PUT", at, "text", "Ann's\nSecond line, yours\nThird line");
        b.save();
        Map<String, String> before = filesOf(two);
        Map<String, Object> r = a.save();
        c.check("what both changed is asked, and nothing is written", isFalse(r.get("ok")) && in(m, r.get("conflicts")) && changed(before, two).isEmpty(), r);
        Object theirs = parse(at(r, "conflicts", m, "text"));
        Object mine = parse(at(a.state().json(), "files", m));
        a.act("step", "files", Py.map(m, PyJson.dumps(mine)), "bases", Py.map(m, PyJson.dumps(theirs)));
        r = a.save("merged", Py.map(m, List.of()));
        c.check("once settled (built on theirs), it is saved", isTrue(r.get("ok")) && "Ann's\nSecond line, mine\nThird line".equals(textOf(two, chapter, id)), r);
    }
}
