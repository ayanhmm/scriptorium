package scriptorium.pages;

import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.Sweep;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.TimeUnit;

import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.with;
import static testsupport.StoryFixtures.writeJson;

/**
 * Test group: menus. The page menus (Sort, Contents, filters in the address, Site Settings ▸ Page menus), outside a browser:
 * their logic in node (src/test/checks/menus/menu-logic.mjs), and what Home's Sort needs from the server. Each story's
 * card.json says when the story was made ("created"), written once when it is made or copied and kept by every later rewrite
 * of the card; a story made before cards kept it has none, and the stories screen is given none for it (the date is never guessed).
 */
public final class MenusTest {
    private MenusTest() {}

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch(), home = AppFolder.scratch();
        Files.createDirectories(home.resolve(".Trash"));
        writeJson(lib.resolve("older/data.json"), story("An older story"));   // made before cards kept the time
        try (TestServer s = TestServer.start(lib, Map.of("HOME", home.toString()))) {
            long t0 = System.currentTimeMillis();
            int st = s.shelf(Py.map("type", "new", "title", "Made Now")).status();
            Map<String, Object> card = loadJson(lib.resolve("made-now/card.json"));
            Object made = card.get("created");
            c.check("a new story's card says when it was made", st == 200 && made instanceof Long t && t0 - 2000 <= t && t <= System.currentTimeMillis() + 2000, card);
            Map<String, Map<String, Object>> listed = listed(s);
            c.check("the stories screen is told when a story was made", Objects.equals(listed.getOrDefault("made-now", Map.of()).get("created"), made), listed.get("made-now"));
            c.check("a story made before cards kept the time has none: nothing is guessed", listed.containsKey("older") && !listed.get("older").containsKey("created")
                    && !loadJson(lib.resolve("older/card.json")).containsKey("created"), listed.get("older"));
            Kit.sleep(0.05);
            s.shelf(Py.map("type", "rename", "folder", "made-now", "title", "Made Now, renamed"));
            Map<String, Object> renamed = loadJson(lib.resolve("made-now/card.json"));
            c.check("renaming keeps the time it was made", Objects.equals(renamed.get("created"), made) && "Made Now, renamed".equals(renamed.get("title")), renamed);
            s.shelf(Py.map("type", "duplicate", "folder", "older"));
            Map<String, Object> cp = loadJson(lib.resolve("an-older-story-copy/card.json"));
            c.check("a copy is a new story: its card says when it was made", cp.get("created") instanceof Long t && t >= t0, cp);
            writeJson(lib.resolve("older/card.json"), with(loadJson(lib.resolve("older/card.json")), "created", "yesterday"));
            c.check("a time that is not a number is not passed on", !listed(s).getOrDefault("older", Map.of("created", 1L)).containsKey("created"));
        }
        logic(c);
        AppFolder.delete(lib);
        AppFolder.delete(home);
    }

    /** What the stories screen lists, by folder. */
    private static Map<String, Map<String, Object>> listed(TestServer s) throws IOException {
        Map<String, Map<String, Object>> out = new LinkedHashMap<>();
        for (Object x : Py.asList(Kit.storiesListed(s).get("stories"))) out.put(String.valueOf(Py.get(x, "folder", "")), Py.asMap(x));
        return out;
    }

    /** The menus' own logic, run in node (menu-logic.mjs): sorting with dates that aren't known, what is kept, the address. */
    private static void logic(Checks c) throws IOException, InterruptedException {
        Path script = Kit.HOME.resolve("src/test/checks/menus/menu-logic.mjs");
        Path err = Files.createTempFile(Kit.TMP_PREFIX, ".err");
        String out, said;
        int code;
        try {
            Process p = Sweep.keep(new ProcessBuilder(List.of("node", script.toString())).directory(Kit.HOME.toFile()).redirectError(err.toFile()).start());
            out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
            if (!p.waitFor(60, TimeUnit.SECONDS)) Kit.end(p);
            code = p.isAlive() ? -1 : p.exitValue();
            said = Files.readString(err, StandardCharsets.UTF_8);
        } catch (IOException none) {   // (no node here)
            c.check("the menus' logic runs in node: " + none.getMessage(), false);
            return;
        } finally {
            Files.deleteIfExists(err);
        }
        Object found;
        try {
            found = Json.parse(out);
        } catch (Json.Bad bad) {
            found = null;
        }
        if (!(found instanceof Map<?, ?> m)) {
            String tail = said.isEmpty() ? out : said;
            c.check("the menus' logic runs in node: " + tail.substring(Math.max(0, tail.length() - 400)), false);
            return;
        }
        c.check("the menus' logic runs in node", code == 0, said);
        m.forEach((k, v) -> c.check("logic: " + k, Py.truthy(v)));
    }
}
