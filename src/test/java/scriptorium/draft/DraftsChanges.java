package scriptorium.draft;

import testsupport.Answer;
import testsupport.Checks;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import static scriptorium.draft.DraftKit.at;
import static scriptorium.draft.DraftKit.filesOf;
import static scriptorium.draft.DraftKit.ids;
import static scriptorium.draft.DraftKit.is;
import static scriptorium.draft.DraftKit.isTrue;
import static scriptorium.draft.DraftKit.load;
import static scriptorium.draft.DraftKit.parse;
import static scriptorium.draft.DraftKit.str;
import static scriptorium.draft.DraftKit.text;
import static scriptorium.draft.DraftKit.told;
import static testsupport.StoryFixtures.detailFile;

/** Test group: drafts (its part on the story's things): chapters, scenes, names and the rest changed in a draft, and what that means for the rest. */
final class DraftsChanges {
    private DraftsChanges() {}

    static void things(Checks c, TestServer s, Path lib, Map<String, Object> d) throws Exception {
        Tab t = new Tab(s, "three");
        Path three = lib.resolve("three");
        Map<String, String> before = filesOf(three);
        Answer a = t.thing("POST", "chapters", "title", "Extra", "after", "m1");
        String fresh = str(a.json(), "id");
        String who = str(d, "entities", 0, "id"), place = str(d, "places", 0, "id"), gone = str(d, "places", 1, "id");
        Answer a2 = t.thing("POST", "scenes/" + fresh, "title", "Opening", "text", "Hello there");
        String sc = str(a2.json(), "id");
        List<Integer> oks = List.of(t.thing("POST", "positions", "character", who, "chapter", fresh, "place", place).status(), t.thing("PUT", "characters/" + who, "name", "Renamed One").status(),
                t.thing("PUT", "chapters/" + fresh + "/texts/summary", "text", "What happens").status(), t.thing("PUT", "title", "title", "New title").status(),
                t.thing("POST", "locations", "name", "The pier").status(), t.thing("DELETE", "locations/" + gone).status());
        List<Integer> all = new ArrayList<>(List.of(a.status(), a2.status()));
        all.addAll(oks);
        c.check("chapters, scenes, positions, names, texts, locations and the title can be changed", all.equals(List.of(200, 200, 200, 200, 200, 200, 200, 200)), all);
        c.check("(still nothing in the story itself)", filesOf(three).equals(before));
        Map<String, Object> r = t.save();
        List<Object> chapters = ids(at(told(s, "/three/chapters"), "chapters"));
        c.check("a chapter added after another is there", isTrue(r.get("ok")) && chapters.size() >= 2 && chapters.subList(0, 2).equals(List.of("m1", fresh))
                && "Hello there".equals(at(told(s, "/three/scenes/" + fresh + "/" + sc), "text")), chapters);
        List<Object> texts = new ArrayList<>();
        for (Map.Entry<String, String> f : filesOf(three).entrySet()) {
            if (List.of("data.json", "index", "chart", "entries", "bodies").contains(f.getKey().split("/")[0])) texts.add(parse(text(f.getValue())));
        }
        String whole = PyJson.dumps(texts);
        boolean left = false;
        for (String k : List.of("id", "e", "h", "a", "b")) left |= whole.contains("\"" + k + "\": " + PyJson.dumps(who));
        c.check("a new name is changed everywhere", !left && whole.contains("\"Renamed One\""));
        c.check("a location taken away leaves no position behind", !whole.contains("\"p\": " + PyJson.dumps(gone)));
        c.check("what isn't there is not found", t.thing("PUT", "chapters/none", "title", "x").status() == 404 && t.thing("POST", "nonsense").status() == 404);
        a = t.thing("POST", "characters", "name", "Renamed One");
        c.check("a name that is taken is refused, saying so", a.status() == 400 && String.valueOf(a.obj().get("error")).contains("taken"), a.text());
        a = t.thing("PUT", "chapters/m1", "colour", "red");
        a2 = t.thing("POST", "relationships", "a", "Renamed One", "b", "Nobody here", "label", "Knows");
        c.check("a field a chapter doesn't have, or a relationship with no one, is refused, never dropped in silence", a.status() == 400 && a2.status() == 400
                && String.valueOf(a.obj().get("error")).contains("colour") && is(t.state().obj().get("unsaved"), 0));
        t.thing("DELETE", "chapters/" + fresh);
        r = t.save();
        List<String> files = new ArrayList<>();
        for (String p : filesOf(three).keySet()) {
            if (p.contains(detailFile("episode:" + fresh)) && !p.startsWith(".") && !p.startsWith("history/") && !p.startsWith("backups/")) files.add(p);
        }
        c.check("a chapter taken away takes its files with it", isTrue(r.get("ok")) && files.isEmpty() && !ids(at(told(s, "/three/chapters"), "chapters")).contains(fresh), files);
        t.act("undo");
        t.save();
        c.check("and Undo brings them back, text and all", "Hello there".equals(at(told(s, "/three/scenes/" + fresh + "/" + sc), "text")));
        Tab o = new Tab(s, "older");
        o.thing("PUT", "chapters/m1", "title", "From the older layout");
        r = o.save();
        c.check("a story of an older layout is split at its first save", isTrue(r.get("ok")) && is(at(load(lib.resolve("older").resolve("data.json")), "meta", "layout"), 4)
                && "From the older layout".equals(at(told(s, "/older/chapters"), "chapters", 0, "title")));
    }

    /** What a chapter moved or taken away means for the rest, as on the page. */
    static void chapters(Checks c, TestServer s, Map<String, Object> d) throws Exception {
        Tab t = new Tab(s, "six");
        Object arc = at(d, "arcs", 0), link = at(d, "links", 0);   // (m1 to m3; from a scene of m1 to m7)
        String arcId = str(arc, "id"), linkId = str(link, "id"), scene = "scenes/" + str(link, "a", "m") + "/" + str(link, "a", "s");
        t.thing("PUT", scene, "text", "She lights [the lamp](#f:" + linkId + ") again");
        t.thing("PUT", "chapters/m3", "after", "m5");
        t.save();
        Object now = told(s, "/six/chapters");
        List<Object> order = ids(at(now, "chapters"));
        c.check("a chapter moved away leaves its arc with the chapters that were in it", order.size() >= 5 && order.subList(2, 5).equals(List.of("m4", "m5", "m3"))
                && List.of("m1", "m2").equals(span(now, arcId)), order);
        t.thing("DELETE", "chapters/m7");
        Map<String, Object> r = t.save();
        c.check("a chapter taken away takes its callbacks along, and the words tied to them become plain text", Py.truthy(r.get("ok"))
                && !PyJson.dumps(told(s, "/six/connections")).contains(linkId) && "She lights the lamp again".equals(at(told(s, "/six/" + scene), "text")));
        t.thing("DELETE", "chapters/m1");
        t.save();
        c.check("an arc that began on it begins on the next one", List.of("m2", "m2").equals(span(told(s, "/six/chapters"), arcId)));
        c.check("a name is taken in any capitals", t.thing("POST", "characters", "name", str(d, "entities", 0, "id").toUpperCase(Locale.ROOT)).status() == 400);
    }

    /** [from, to] of one arc, or null when there is none. */
    private static List<Object> span(Object chapters, String arc) {
        for (Object x : Py.asList(at(chapters, "arcs"))) if (arc.equals(at(x, "id"))) return Py.list(at(x, "from"), at(x, "to"));
        return null;
    }
}
