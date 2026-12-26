package scriptorium.store;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.StoryFixtures;
import testsupport.TestServer;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Test group: windows. The app as someone on Windows gets it. SCRIPTORIUM_COMPUTER=windows makes any computer give Windows'
 * words and choices, so this runs on a Mac too; on a real Windows it is simply the app.
 */
public final class WindowsServerTest {
    private WindowsServerTest() {}

    private static final String TITLE = "⌘Z in the Trash on this Mac";

    private static List<Object> stories(String home) {
        Map<String, Object> lib = Kit.storiesListedFrom(home);
        return Py.asList(lib.get("stories"));
    }

    private static Object title(Path lib, String folder) {
        return Py.get(Py.asMap(StoryFixtures.loadJson(lib.resolve(folder).resolve("data.json"), Map.of())).get("meta"), "title", null);
    }

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        StoryFixtures.writeJson(lib.resolve("tale/data.json"), StoryFixtures.story(TITLE));
        TestServer s = TestServer.start(lib, Map.of("SCRIPTORIUM_COMPUTER", "windows"));
        String home = s.get("/").text(), page = s.get("/story/tale/chart").text();
        StringBuilder all = new StringBuilder();
        for (String v : List.of("chart", "scenes", "connections", "table", "writing", "map")) all.append(s.get("/story/tale/" + v).text());
        String own = all.toString().replace(TITLE, "");
        Matcher m = Pattern.compile(".{0,30}[⌘⌥⇧⌃].{0,20}").matcher(own);
        String left = m.find() ? m.group() : null;
        c.check("no key of a Mac's keyboard is left on a story's pages" + (left != null ? ": " + left : ""), left == null);
        c.check("the keys are said as Windows says them (Ctrl+B, Ctrl+Shift+X, Alt-click; the shortcuts that can be changed say theirs in the page: dec24_keys3.js)",
                own.contains("Ctrl+B while writing here") && own.contains("Ctrl+Shift+X") && own.contains("Alt-click") && own.contains("Shift-click"));
        c.check("the stories screen says where a deleted story goes on Windows", home.contains("to the Recycle Bin?") && home.contains("deleted-stories folder beside your stories")
                && !home.replace("Z in the Trash on this Mac", "").contains("the Trash"));
        List<Object> listed = stories(home);
        c.check("what the writer wrote is left exactly as it is", page.contains(TITLE) && !listed.isEmpty() && TITLE.equals(Py.asMap(listed.get(0)).get("title")));
        Matcher sc = Pattern.compile("<script>(.*?)</script>", Pattern.DOTALL).matcher(page);
        String longest = "";
        while (sc.find()) if (sc.group(1).length() > longest.length()) longest = sc.group(1);
        Path f = lib.resolve("page.js");
        Files.writeString(f, longest, StandardCharsets.UTF_8);
        c.check("the page's script still reads as a script with Windows' words in it", Kit.run(List.of("node", "--check", f.toString()), Map.of(), null, 60).code() == 0);
        Files.delete(f);
        String[][] names = {{"Con", "con-story"}, {"AUX!", "aux-story"}, {"Com1", "com1-story"}, {"Console", "console"}};
        for (String[] n : names) {
            Map<String, Object> a = s.shelf(Py.map("type", "new", "title", n[0])).obj();
            c.check("a story called " + n[0] + " gets a folder Windows takes (" + n[1] + "), and opens", a.equals(Map.of("open", n[1])) && n[0].equals(title(lib, n[1]))
                    && s.get("/story/" + n[1] + "/chart").status() == 200);
        }
        List<Integer> odd = new ArrayList<>();
        for (String n : List.of("tale.", "tale%20", "a%3Fb", "a%7Cb", "con")) odd.add(s.get("/story/" + n + "/chart").status());
        c.check("a name Windows can't hold is no story: the answer is 404, not an error", odd.equals(List.of(404, 404, 404, 404, 404)));
        if (!Kit.ON_WINDOWS) {   // (a pretend Windows has no Recycle Bin, as a network drive has none)
            for (int i = 0; i < 2; i++) {
                s.shelf(Py.map("type", "delete", "folder", "console"));
                s.shelf(Py.map("type", "new", "title", "Console"));
            }
            Path kept = lib.resolve("deleted-stories");
            c.check("with no Recycle Bin a deleted story is kept whole in deleted-stories, a second one of the name beside it",
                    "Console".equals(title(kept, "console")) && "Console".equals(title(kept, "console 2")));
            List<String> folders = new ArrayList<>();
            for (Object o : stories(s.get("/").text())) folders.add(String.valueOf(Py.asMap(o).get("folder")));
            folders.sort(null);
            c.check("and is not listed as a story", folders.equals(List.of("aux-story", "com1-story", "con-story", "console", "tale")));
        } else {
            Map<String, Object> a = s.shelf(Py.map("type", "delete", "folder", "console")).obj();
            c.check("a deleted story leaves the stories folder", a.equals(Map.of("ok", true)) && !Files.exists(lib.resolve("console")));
        }
        s.stop();
        s = TestServer.start(lib, Map.of("SCRIPTORIUM_COMPUTER", "mac"));
        page = s.get("/story/tale/chart").text();
        c.check("on a Mac the words stay a Mac's", page.contains("⌘B while writing here") && !page.contains("Ctrl+B while writing here"));
        s.stop();
        AppFolder.delete(lib);
    }
}
