package scriptorium.library;

import scriptorium.util.Json;
import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.Sweep;
import testsupport.TestServer;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Test groups: basics, settings, sources and library (basics_checks.py): the server starts and answers, its settings, what
 * the sources must hold, and the stories screen (the last in LibraryChecks).
 */
public final class BasicsTest {
    private BasicsTest() {}

    private static final Pattern BOOT = Pattern.compile("<script>window.__LIB=(.*?);window.__TL_SERVER=\\{\\};window.__ADDONS=(\\{[^<]*?\\});window.__ADDONS_OFF=\\[\\];</script>", Pattern.DOTALL);

    public static void basics(Checks c) throws Exception {
        try (TestServer s = TestServer.start()) {
            c.check("it starts and prints the link with its secret, at scriptorium.localhost", s.link.endsWith("http://scriptorium.localhost:" + s.port + "/?t=" + s.token) && s.token.length() >= 30, s.link);
            c.check("it answers at scriptorium.localhost, localhost and 127.0.0.1, and refuses any other name", s.getHost("/", "scriptorium.localhost:" + s.port).status() == 200 && s.getHost("/", "localhost:" + s.port).status() == 200
                    && s.get("/").status() == 200 && s.getHost("/", "evil.example:" + s.port).status() == 403);
            Map<String, String> evil = Map.of("Origin", "http://evil.example");
            c.check("a page from another site is refused (its Origin)", s.get("/", evil).status() == 403 && s.post("/api/stories", Py.map("title", "x"), evil).status() == 403);
            c.check("no secret, no access", s.getNoCookie("/").status() == 401);
            Answer a = s.getNoCookie("/?t=" + s.token);
            String cookie = a.header("set-cookie");
            c.check("the link sets the secret as a cookie (HttpOnly, SameSite=Strict) and goes to the stories", a.status() == 303 && a.header("location").equals("/") && cookie.contains("tl" + s.port + "=" + s.token)
                    && cookie.contains("HttpOnly") && cookie.contains("SameSite=Strict"), a.headers());
            c.check("a wrong secret in the link is not taken", s.getNoCookie("/?t=wrong").status() == 401);
            a = s.get("/");
            String html = a.text();
            c.check("every answer says not to keep it, and not to guess its type", a.header("cache-control").equals("no-store") && a.header("x-content-type-options").equals("nosniff") && a.header("referrer-policy").equals("no-referrer"));
            Matcher boot = BOOT.matcher(html);
            boolean found = boot.find();
            Object lib = found ? parsed(boot.group(1)) : null;
            c.check("the stories screen carries its data and the tab icon", found && "Scriptorium".equals(Py.get(lib, "name", null)) && html.contains("href=\"/favicon.png\"") && !html.contains("<!--__BOOT__-->"));
            c.check("the stories screen is told which add-ons are installed (Import a story asks for AI agents first)", found && parsed(boot.group(2)) instanceof Map && html.contains("window.__ADDONS['ai-agents']"));
            c.check("the stories screen has the guide for AI agents in it", !html.contains("<!--__AIGUIDE__-->") && html.contains("name: scriptorium-import"));
            byte[] png = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'};
            for (String n : List.of("favicon.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png")) {
                Answer p = s.getNoCookie("/" + n);
                c.check("/" + n + " is a picture anyone may fetch (nothing private)", p.status() == 200 && p.header("content-type").equals("image/png") && Arrays.equals(Arrays.copyOf(p.body(), 8), png));
            }
            c.check("an unknown address is 404", s.get("/nothing-here").status() == 404);
            c.check("a request that is not from the page (no X-TL header) is refused", s.req("POST", "/api/stories", "{\"title\": \"x\"}", Map.of("X-TL", "0")).status() == 403);
            c.check("a request without the secret is refused", s.postNoCookie("/api/stories", Py.map("title", "x")).status() == 403);
            c.check("other methods are refused", s.req("PUT", "/").status() == 405);
        }
    }

    /** JSON text as Python's json.loads, or null when it isn't JSON. */
    static Object parsed(String json) {
        try {
            return Json.parse(json);
        } catch (Json.Bad e) {
            return null;
        }
    }

    public static void settings(Checks c) throws Exception {
        // settings.txt (checked in a copy of the app's folder, so the real settings.txt is never touched): still read, with notes for lines that are ignored; no longer made when missing
        Path app = AppFolder.scratch(), lib = AppFolder.scratch();
        try {
            for (String d : List.of("static", "src/main/resources/configs")) AppFolder.copy(Kit.HOME.resolve(d), app.resolve(d));
            Path txt = app.resolve("settings.txt");
            Files.writeString(txt, "# a note\n\nport = 0\ngoogleClientId = 12-ab.apps.googleusercontent.com\nfeedbackUrl = https://example.org/form?a=1&b=2\ncontactEmail = not an email\nunknownThing = 1\ngoogleDriveApi = http://insecure.example/\nthis line has no equals\n", StandardCharsets.UTF_8);
            List<String> out = started(app, lib, 20);
            List<String> notes = out.stream().filter(l -> l.startsWith("settings.txt:")).toList();
            c.check("settings.txt is read: notes and blanks skipped, bad or unknown lines named and ignored", notes.size() == 4 && any(notes, "unknownThing") && any(notes, "googleDriveApi") && any(notes, "contactEmail") && any(notes, "has no equals"), notes);
            Files.delete(txt);
            out = started(app, lib, Integer.MAX_VALUE);
            String last = out.isEmpty() ? "" : out.get(out.size() - 1);
            c.check("a missing settings.txt is no longer made (item 14: the settings are JSON now), and the app still starts", !Files.exists(txt) && last.contains("?t="), out);
            c.check("settings.txt is not in git (the ignore rules say so; no git is run: review 2026-12-09 #15)", Kit.ignoreRules().contains("settings.txt"));
        } finally {
            AppFolder.delete(app);
            AppFolder.delete(lib);
        }
    }

    /** Starts the app of this folder with java itself, reads what it prints up to its link (at most so many lines), and stops it. */
    private static List<String> started(Path app, Path lib, int most) throws IOException {
        ProcessBuilder b = new ProcessBuilder(Kit.JAVA, "-Dscriptorium.home=" + app, "-cp", Kit.CLASSES, "scriptorium.Main", "--port", "0", "--data-dir", lib.toString()).redirectErrorStream(true);
        Process p = Sweep.keep(b.start());
        List<String> out = new ArrayList<>();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8))) {
            for (int i = 0; i < most; i++) {
                String line = r.readLine();
                if (line == null) break;
                out.add(line);
                if (line.contains("?t=")) break;
            }
        } finally {
            Kit.end(p);
        }
        return out;
    }

    private static boolean any(List<String> lines, String part) { return lines.stream().anyMatch(l -> l.contains(part)); }

    /** What the sources must hold, read from the files themselves. */
    public static void sources(Checks c) throws Exception {
        Map<String, Object> rules = Py.asMap(parsed(Kit.read("src/main/resources/configs/storage-rules.json")));
        Matcher m = Pattern.compile("var MAX_SCENES = (\\d+), MAX_TEXT = (\\d+), MAX_NOTES = (\\d+), MAX_NOTE = (\\d+);").matcher(Kit.read("static/page/js/core/arcs.js"));
        boolean limits = m.find();
        String[] keys = {"maxScenes", "maxText", "maxNotes", "maxNoteText"};
        for (int i = 0; limits && i < 4; i++) limits = Long.valueOf(m.group(i + 1)).equals(rules.get(keys[i]));
        c.check("the page's text limits are the storage rules' (static/page/js/core/arcs.js and src/main/resources/configs/storage-rules.json agree)", limits);
        Set<String> listed = new HashSet<>(), parts = new HashSet<>();
        Matcher inc = Pattern.compile("<!--#include (js/[\\w./-]+)-->").matcher(Kit.read("static/page/page.html"));
        while (inc.find()) listed.add(inc.group(1));
        Path page = Kit.HOME.resolve("static/page");
        for (Path f : AppFolder.files(page.resolve("js"))) {
            String rel = Kit.inside(f, page);
            if (rel.endsWith(".js") && Arrays.stream(rel.split("/")).noneMatch(x -> x.startsWith("."))) parts.add(rel);   // (as glob: no hidden files or folders)
        }
        c.check("every part in static/page/js/ is in the page, and every part the page names is there", listed.equals(parts), listed.size() + " listed, " + parts.size() + " there");
        Pattern into = Pattern.compile("\\.\\./(web|mac-app)\\b|['\"/](web|mac-app)/(src|site|tests|user-data)\\b");
        String self = "src/test/checks/basics_checks.py";   // (the Python group holds the guide's old paths itself; here they are built up)
        List<String> out = new ArrayList<>();
        for (String f : Kit.sourceFiles()) {
            Path p = Kit.HOME.resolve(f);
            if (!Files.isRegularFile(p) || f.equals(self)) continue;
            if (into.matcher(new String(Files.readAllBytes(p), StandardCharsets.UTF_8)).find()) out.add(f);
        }
        c.check("the app needs nothing from web/ or mac-app/ (no path into them in its sources, pages or tests)", out.isEmpty(), out);
        String guide = Kit.read("README.md");
        c.check("#14 the guide gives the app's own commands and paths, not the web version's", List.of("web/scriptorium.py", "web/" + "tests/run-tests.py", "`user-data/images/`", "rebuilding the web version").stream().noneMatch(guide::contains)
                && guide.contains("./run.sh --list") && guide.contains("src/test/run.sh --changed"));
        List<String> ignored = Kit.ignoreRules();
        c.check("nothing of the user's is in git (user-data/, settings.txt, build/ ignored; read from .gitignore, no git is run)", ignored.containsAll(List.of("user-data/", "settings.txt", "build/", "src/test/checks/.last-pass.json", "archive/*/tests/.last-pass.json", "src/test/checks/.page-last-pass.json")));
    }

    public static void library(Checks c) throws Exception { LibraryChecks.run(c); }
}
