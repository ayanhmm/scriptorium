package scriptorium.pages;

import scriptorium.util.Json;
import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Py;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: pages. Each view of a story is a page of its own, /story/&lt;name&gt;/&lt;view&gt;, with only its own code; old links go
 * on to them; the read-only copy stays one file with every view. (What the pages do in a browser: scripts/pages1.js.)
 */
public final class PagesTest {
    private PagesTest() {}

    /** A function of each view's own code, and the add-on each view needs. */
    static final Map<String, String> OWN = Map.of("chart", "renderChart", "scenes", "buildBoard", "connections", "buildRel", "writing", "enterWriting", "map", "buildMap");
    static final Map<String, Object> NEEDS = Map.of("chart", "timeline-chart", "scenes", "scene-board", "connections", "connections", "writing", "writing-desk", "map", "maps");
    static final List<String> VIEWS = List.of("chart", "scenes", "connections", "writing", "map");

    /** One page: its code, where it sends on to (or null), and its text. */
    record Got(int status, String location, String text) {
        boolean goesTo(int st, String to) { return status == st && to.equals(location); }
    }

    static Got get(TestServer s, String path) throws IOException {
        Answer a = s.get(path);
        return new Got(a.status(), a.headers().get("location"), a.text());
    }

    /** What the page is told about itself (var SERVER): the JSON value after it. */
    static Map<String, Object> told(String page) throws IOException {
        int at = page.indexOf("var SERVER = ");
        if (at < 0) throw new IOException("the page has no var SERVER");
        at += "var SERVER = ".length();
        Map<String, Object> o = Json.object(page.substring(at, jsonEnd(page, at)));
        if (o == null) throw new IOException("var SERVER is not a JSON object");
        return o;
    }

    /** Where the JSON object that starts at i ends (as raw_decode reads it). */
    private static int jsonEnd(String t, int i) {
        int depth = 0;
        boolean inString = false;
        for (int k = i; k < t.length(); k++) {
            char ch = t.charAt(k);
            if (inString) {
                if (ch == '\\') k++;
                else if (ch == '"') inString = false;
            } else if (ch == '"') {
                inString = true;
            } else if (ch == '{' || ch == '[') {
                depth++;
            } else if ((ch == '}' || ch == ']') && --depth == 0) {
                return k + 1;
            }
        }
        return t.length();
    }

    /** The views whose own code is in a page. */
    static Set<String> hasCode(String t) {
        Set<String> out = new java.util.TreeSet<>();
        OWN.forEach((k, f) -> { if (t.contains("function " + f + "(")) out.add(k); });
        return out;
    }

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        String name = "Récit d'été";
        writeLayout4(lib.resolve("tale"), story());
        writeLayout4(lib.resolve(name), story());
        TestServer s = TestServer.start(lib);
        String chart = "/story/tale/chart", q = TestServer.quotePath(name), odd = TestServer.quotePath("A&B é");
        try {
            Map<String, Got> pages = new LinkedHashMap<>();
            for (String v : VIEWS) pages.put(v, get(s, "/story/tale/" + v));
            pages.put("table", get(s, "/story/tale/table"));
            c.check("every view has its page", pages.values().stream().allMatch(g -> g.status() == 200 && g.text().contains("The Salt Road")));
            boolean own = true;
            for (Map.Entry<String, Got> e : pages.entrySet()) own &= hasCode(e.getValue().text()).equals(e.getKey().equals("table") ? Set.of() : Set.of(e.getKey()));
            c.check("each page has the code of its own view and of no other", own);
            boolean about = true, icons = true;
            for (Map.Entry<String, Got> e : pages.entrySet()) {
                Map<String, Object> a = told(e.getValue().text());
                Map<String, Object> views = Py.asMap(a.get("views")), addons = new LinkedHashMap<>();
                views.forEach((k, x) -> addons.put(k, Py.asMap(x).get("addon")));
                about &= e.getKey().equals(a.get("view")) && addons.equals(NEEDS);
                Map<String, Object> map = Py.asMap(views.get("map"));
                icons &= "Map".equals(map.get("name")) && String.valueOf(map.get("icon")).contains("<path");
            }
            c.check("a page is told which view it is, and which add-on each view needs", about);
            c.check("an add-on's own view is told with its name and picture, for the left menu of the other pages", icons);
            Got g = get(s, "/story/tale");
            c.check("the story's own address goes on to the view chosen in Site Settings (this browser keeps the choice)",
                    g.status() == 200 && g.text().contains("location.replace(") && g.text().contains("story = \"tale\"") && g.text().length() < 3000);
            c.check("an old link goes to that view's page, with what it opens", get(s, "/story/tale?view=scenes&open=char.Mira&tab=notes").goesTo(302, "/story/tale/scenes?open=char.Mira&tab=notes"));
            c.check("also with accents, and words that need writing out", get(s, "/story/" + q + "?view=table&open=char." + odd).goesTo(302, "/story/" + q + "/table?open=char." + odd));
            boolean toChart = true;
            for (String x : List.of("/nowhere", "?view=nowhere", "/table/more")) toChart &= get(s, "/story/tale" + x).goesTo(302, chart);
            c.check("a view there is not goes to the chart", toChart);
            c.check("a story there is not has no pages", get(s, "/story/nope/chart").status() == 404 && get(s, "/story/nope").status() == 404);
            boolean settings = true;
            for (String at : List.of("/", "/story/tale/chart", "/story/tale/table", "/guide")) {
                String x = get(s, at).text(), tight = x.replace(": ", ":");
                settings &= x.contains("function openSettings(") && x.contains("function flagsCall(") && x.contains("function backupMake(") && tight.contains("\"root\":") && tight.contains("\"writer\":");
            }
            c.check("Site Settings is a pop-up on every page: each has all its parts, and is told where the stories are and whose saves they will be", settings);
            c.check("the old address of Site Settings opens it over Home, at the same part", get(s, "/settings?part=saving&back=/story/tale/chart").goesTo(302, "/?popup=settings.saving") && get(s, "/settings").goesTo(302, "/?popup=settings"));
            c.check("and takes nothing else from the address along", get(s, "/settings?part=" + TestServer.quotePath("x&y=//evil.example")).goesTo(302, "/?popup=settings"));
            c.check("Site Settings needs the secret", s.getNoCookie("/settings").status() == 401);
            c.check("the pages need the secret", s.getNoCookie("/story/tale/chart").status() == 401 && s.getNoCookie("/story/tale").status() == 401);
            Answer copy = s.req("POST", "/api/viewable/tale", story());
            String ct = copy.text();
            c.check("the read-only copy is one file with every view", copy.status() == 200 && OWN.values().stream().allMatch(f -> ct.contains("function " + f + "(")) && ct.contains("var SERVER = null"));
            s.post("/api/feature-flags", Py.map("id", "maps", "on", false));
            c.check("a view turned off has no page, and the others no longer name it",
                    get(s, "/story/tale/map").goesTo(302, chart) && !Py.asMap(told(get(s, "/story/tale/chart").text()).get("views")).containsKey("map"));
        } finally {
            s.stop();
            AppFolder.delete(lib);
        }
    }
}
