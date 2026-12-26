package scriptorium.addons;

import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.TestServer;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;

/**
 * Test group: addons. A folder in user-additional-features/ (here the tests' own, src/test/checks/fixtures/addons/) puts its page
 * parts into the page and answers its own requests; without it, its places are empty.
 */
public final class AddonsTest {
    private AddonsTest() {}

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        Path empty = AppFolder.scratch();
        try {
            writeJson(lib.resolve("tale").resolve("data.json"), story());
            withTestAddon(c, lib);
            try (TestServer s = TestServer.start(lib, Map.of("SCRIPTORIUM_ADDONS", empty.toString()))) {
                AddonsTest2.without(c, s, lib);
            }
            try (TestServer s = TestServer.start(lib)) {
                AddonsTest2.ownAddons(c, s);
            }
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(empty);
        }
    }

    private static void withTestAddon(Checks c, Path lib) throws Exception {
        try (TestServer s = TestServer.start(lib, Map.of("SCRIPTORIUM_ADDONS", Kit.HOME.resolve("src/test/checks/fixtures/addons").toString()))) {
            String page = s.get("/story/tale/chart").text();
            Matcher m = Pattern.compile("var ADDONS = (\\{[^;]*\\});").matcher(page);
            boolean found = m.find();
            String listed = found ? m.group(1) : "";
            c.check("an add-on in its place is loaded, and the page is told which are here", found && Py.map("scene-board", true).equals(Json.parse(listed)), listed);
            c.check("its page parts go into the page where it marks their place (script, styles, markup)", page.contains("window.__testAddon = ADDONS['scene-board'] === true;") && page.contains(".test-addon-mark") && page.contains("id=\"testAddonMark\"") && !page.contains("<!--#addon"));
            Object pong = s.get("/addons/test/ping").json();
            c.check("its server part is built with the app, started, and answers its own address (behind the secret)", s.post("/addons/test/ping", Map.of()).status() == 404 && s.get("/addons/test/ping").status() == 200 && Py.map("pong", true, "started", "yes").equals(pong) && s.getNoCookie("/addons/test/ping").status() == 401, pong);
            Object r = s.post("/api/stories/tale/addons/testEcho", Py.map("x", "hello")).json();
            c.check("it answers its own save-time requests, for the story asked about", Py.map("ok", true, "echo", "hello", "story", "tale").equals(r), r);
            c.check("a folder deeper than user-additional-features/<folder> is ignored", found && !page.contains("Too deep") && !listed.contains("\"storylines\""));
            c.check("#2 an add-on with a page part missing, or its server part not built, is left out (not half installed), and the server says why", found && !listed.contains("\"storylines\"") && !listed.contains("\"pictures\"") && said(s, "half-storylines: left out until it is complete") && said(s, "half-pictures: left out until it is complete"), s.lines);
            c.check("a folder whose addon.json has a bad id is named when the server starts, and ignored", said(s, "Bad-Id/addon.json ignored"), s.lines);
        }
    }

    /** Did the server print this before its link? */
    private static boolean said(TestServer s, String what) {
        for (String l : s.lines) if (l.contains(what)) return true;
        return false;
    }

    /** A one-pixel picture, as the page sends one. */
    static final String PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

    static void picture(Path lib) throws java.io.IOException {
        Files.createDirectories(lib.resolve("tale").resolve("images"));
        Files.write(lib.resolve("tale").resolve("images").resolve("img-1.png"), new byte[] {(byte) 0x89, 'P', 'N', 'G'});
    }
}
