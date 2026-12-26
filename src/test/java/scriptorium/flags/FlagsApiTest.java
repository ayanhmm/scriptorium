package scriptorium.flags;

import testsupport.AppFolder;
import testsupport.Answer;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: flags_api (the Python group "flags"; a Java unit group is already called flags). Site Settings > Feature flags
 * (/api/feature-flags): a part turned off is gone from the page and its requests are not answered, the story keeps what was
 * written with it, and the switch is kept.
 */
public final class FlagsApiTest {
    private static final Pattern HOME_BOOT = Pattern.compile("window.__LIB=(.*?);window.__TL_SERVER");
    private static final Pattern SETTINGS_BOOT = Pattern.compile("window.__LIB=(.*?);</script>");

    private FlagsApiTest() {}

    /** What the switches answer: (status, {id: row}). */
    private record Rows(int status, Map<String, Map<String, Object>> rows) {
        Map<String, Object> row(String id) { return rows.getOrDefault(id, new LinkedHashMap<>()); }
    }

    private static Rows ask(TestServer s) throws IOException { return ask(s, null, null, true); }

    private static Rows ask(TestServer s, Map<String, Object> change) throws IOException { return ask(s, change, null, true); }

    private static Rows ask(TestServer s, Map<String, Object> change, Map<String, String> headers, boolean cookie) throws IOException {
        Answer a = s.req(change != null ? "POST" : "GET", "/api/feature-flags", change, headers, cookie, null);
        Map<String, Map<String, Object>> rows = new LinkedHashMap<>();
        Object o = a.json();
        if (o instanceof Map<?, ?>) for (Object r : Py.asList(Py.asMap(o).get("addons"))) rows.put(String.valueOf(Py.asMap(r).get("id")), Py.asMap(r));
        return new Rows(a.status(), rows);
    }

    private static String page(TestServer s) throws IOException { return s.get("/story/tale/scenes").text(); }

    /** What a page is started with (window.__LIB), or an empty map. */
    private static Map<String, Object> boot(Pattern p, String html) {
        Matcher m = p.matcher(html);
        if (!m.find()) return new LinkedHashMap<>();
        return Py.asMap(scriptorium.util.Json.object(m.group(1)));
    }

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        writeLayout4(lib.resolve("tale"), story());
        TestServer s = TestServer.start(lib);
        try {
            Rows r = ask(s);
            boolean all = true;
            for (Map<String, Object> row : r.rows().values()) {
                all &= Py.truthy(row.get("on")) && Py.truthy(row.get("present")) && !Py.truthy(row.get("locked")) && Py.truthy(row.get("name")) && Py.truthy(row.get("what"));
            }
            c.check("every add-on has a switch, on at first", r.status() == 200 && r.rows().size() == 8 && all, r.rows());
            c.check("the page has the part while it is on", page(s).contains("function buildBoard("));
            r = ask(s, Py.map("id", "scene-board", "on", false));
            c.check("a switch turns a part off", r.status() == 200 && !Py.truthy(r.row("scene-board").get("on")) && Py.truthy(r.row("connections").get("on")));
            String p = page(s);
            c.check("the page is then made without it, and told why", !p.contains("function buildBoard(") && p.replace("\"off\":[\"", "\"off\": [\"").contains("\"off\": [\"scene-board\"]"));
            ask(s, Py.map("id", "ai-agents", "on", false));
            Answer call = s.post("/api/stories/tale/addons/suggestions", Map.of());
            c.check("the server does not answer for a part that is off", call.text().contains("Unknown request"), call.status() + " " + call.text());
            c.check("a switch that is unclear or for nothing is refused", ask(s, Py.map("id", "scene-board")).status() == 400 && ask(s, Py.map("id", "nope", "on", true)).status() == 404);
            c.check("a stranger can neither read nor move the switches", refused(ask(s, null, null, false).status()) && refused(ask(s, Py.map("id", "maps", "on", false), null, false).status()));
            int other = ask(s, Py.map("id", "maps", "on", false), Map.of("X-TL", ""), true).status();
            c.check("another site cannot move them", (other == 400 || other == 403) && Py.truthy(ask(s).row("maps").get("on")));
            Object shipped = Kit.load(Kit.HOME.resolve("src/main/resources/configs/features/feature-flags.json"), null);
            c.check("the flag file ships Developer tools allowed (item 29)", Boolean.TRUE.equals(Py.get(Py.get(Py.get(shipped, "builtin", null), "developer-tools", null), "allowed", null)));
            Map<String, Object> libBoot = boot(HOME_BOOT, s.get("/").text()), setBoot = boot(SETTINGS_BOOT, s.get("/settings").text());
            List<Object> dev = List.of("developer-tools");
            c.check("Home, Site Settings and a story's page are told Developer tools are allowed (item 29)", dev.equals(libBoot.get("builtin")) && dev.equals(setBoot.get("builtin"))
                    && Pattern.compile("\"builtin\": ?\\[\"developer-tools\"\\]").matcher(page(s)).find());
            List<Object> folders = new ArrayList<>();
            for (Object x : Py.asList(boot(HOME_BOOT, s.get("/").text()).get("stories"))) folders.add(Py.asMap(x).get("folder"));
            c.check("the folder with the switches is not taken for a story", Files.exists(lib.resolve(".settings").resolve("feature-flags.json")) && folders.equals(List.of("tale")), folders);
        } finally {
            s.stop();
        }
        s = TestServer.start(lib);
        try {
            c.check("the switches are kept for the next start", !Py.truthy(ask(s).row("scene-board").get("on")) && !page(s).contains("function buildBoard("));
            Rows r = ask(s, Py.map("id", "scene-board", "on", true));
            c.check("turned on again, it is back", Py.truthy(r.row("scene-board").get("on")) && page(s).contains("function buildBoard("));
        } finally {
            s.stop();
            AppFolder.delete(lib);
        }
    }

    private static boolean refused(int status) { return status == 401 || status == 403; }
}
