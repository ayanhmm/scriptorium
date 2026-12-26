package scriptorium.guide;

import scriptorium.util.Json;
import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Test groups: guide and guide_reader, the user's guide at /guide (item 9). "guide": a part is served with the page, every part
 * listed; only files right in docs/guide/ are read (a name with ../ or an escaped slash, a shortcut out of the folder, README.md,
 * a hidden or unknown name: the 404 page); a .md's HTML reaches the page only as text inside its data; pictures only from
 * pictures/ and never an SVG; it needs the secret. It runs on a guide folder of its own (SCRIPTORIUM_GUIDE),
 * then once on the real docs/guide/. "guide_reader": the page's own Markdown reader, in node (src/test/checks/markdown_check.js).
 */
public final class GuideTest {
    private GuideTest() {}

    static final byte[] PNG = Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkAAIAAAoAAv/lxKUAAAAASUVORK5CYII=");
    private static final Pattern LIB = Pattern.compile("window\\.__LIB=(\\{.*?\\});</script>", Pattern.DOTALL);
    private static final List<String> BAD = List.of("/guide/../settings", "/guide/..%2F..%2Fbeside", "/guide/..%2Fbeside", "/guide/%2e%2e%2Fbeside", "/guide/..%5Cbeside",
            "/guide/a/b", "/guide/README", "/guide/.hidden", "/guide/01-first.md", "/guide/nothing-here", "/guide/03-out", "/guide/pictures/..%2F01-first.md",
            "/guide/pictures/../01-first.md", "/guide/pictures/out.png", "/guide/pictures/draw.svg", "/guide/pictures/none.png");

    /** What the page was told: window.__LIB. */
    static Map<String, Object> boot(String html) {
        Matcher m = LIB.matcher(html);
        Map<String, Object> o = m.find() ? Json.object(m.group(1)) : null;
        return o == null ? new java.util.LinkedHashMap<>() : o;
    }

    static List<Object> parts(Map<String, Object> b) { return Py.asList(b.get("parts")); }

    static boolean has(byte[] body, String what) { return new String(body, StandardCharsets.ISO_8859_1).contains(what); }

    static void write(Path p, String text) throws IOException { Files.writeString(p, text, StandardCharsets.UTF_8); }

    public static void guide(Checks c) throws Exception {
        Path root = AppFolder.scratch(), g = root.resolve("guide"), out = root.resolve("outside");
        Files.createDirectories(g.resolve("pictures"));
        Files.createDirectories(out);
        write(g.resolve("01-first.md"), "# The first part\n\nHello <script>alert(1)</script></script><img src=x onerror=alert(2)> and [the second](02-second.md).\n");
        write(g.resolve("02-second.md"), "# The second part\n\nSecond words.\n");
        write(g.resolve("README.md"), "# Contents\n\nNot a part.\n");
        write(g.resolve(".hidden.md"), "# Hidden\n");
        Files.write(g.resolve("pictures/pic.png"), PNG);
        write(g.resolve("pictures/draw.svg"), "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>");
        write(out.resolve("secret.md"), "# Outside\n\nSECRET-WORDS-OUTSIDE\n");
        byte[] secret = Arrays.copyOf(PNG, PNG.length + 6);
        System.arraycopy("SECRET".getBytes(StandardCharsets.US_ASCII), 0, secret, PNG.length, 6);
        Files.write(out.resolve("secret.png"), secret);
        write(root.resolve("beside.md"), "# Beside\n\nSECRET-WORDS-BESIDE\n");
        boolean linked = true;
        try {
            Files.createSymbolicLink(g.resolve("03-out.md"), out.resolve("secret.md"));
            Files.createSymbolicLink(g.resolve("pictures/out.png"), out.resolve("secret.png"));
        } catch (IOException | UnsupportedOperationException e) {
            linked = false;   // (Windows without the right to make one: the name checks below still run)
        }
        TestServer s = TestServer.start(AppFolder.scratch(), Map.of("SCRIPTORIUM_GUIDE", g.toString()));
        try {
            Answer a = s.get("/guide/01-first");
            String html = a.text();
            Map<String, Object> b = boot(html);
            List<Object> ps = parts(b);
            List<Object> names = new ArrayList<>();
            for (Object p : ps) names.add(Py.asMap(p).get("name"));
            c.check("/guide/<part> serves that part as a page, with every part listed (README.md, a hidden file and a shortcut left out)",
                    a.status() == 200 && a.header("content-type").startsWith("text/html") && "01-first".equals(b.get("part")) && names.equals(List.of("01-first", "02-second"))
                            && "The first part".equals(Py.asMap(ps.get(0)).get("title")));
            c.check("the part's words reach the page whole (its HTML too, as text)",
                    !ps.isEmpty() && String.valueOf(Py.asMap(ps.get(0)).get("text")).contains("Hello <script>alert(1)</script></script><img src=x onerror=alert(2)>"));
            c.check("HTML in a .md never stands in the page as HTML: every < in its data is \\u003c",
                    !html.contains("alert(1)</script>") && !html.contains("<img src=x onerror") && html.contains("\\u003cscript>alert(1)\\u003c/script>"));
            c.check("the page has the guide's own Markdown reader and the skip link", html.contains("function mdRender") && html.contains("function mdParse") && html.contains("class=\"skip-link\""));
            a = s.get("/api/guide");
            c.check("/api/guide gives the parts' names and titles only, not their text (the ⌘K box)",
                    a.status() == 200 && Py.map("parts", List.of(Py.map("name", "01-first", "title", "The first part"), Py.map("name", "02-second", "title", "The second part"))).equals(a.json()));
            a = s.get("/guide");
            c.check("/guide opens the first part", a.status() == 200 && "01-first".equals(boot(a.text()).get("part")));
            c.check("another part by its name", s.get("/guide/02-second").status() == 200);
            for (String bad : BAD) {
                a = s.get(bad);
                c.check(bad + " is refused (404), and nothing from outside the folder is sent", a.status() == 404 && !has(a.body(), "SECRET") && !has(a.body(), "Hello"));
            }
            for (String p : List.of("/guide", "/guide/02-second")) c.check(p + ": nothing of a file outside the folder is in it", !has(s.get(p).body(), "SECRET"));
            if (linked) {
                c.check("a shortcut (symbolic link) to a file outside docs/guide/ is never read, as a part or a picture",
                        s.get("/guide/03-out").status() == 404 && s.get("/guide/pictures/out.png").status() == 404);
            }
            a = s.get("/guide/pictures/pic.png");
            c.check("a picture in pictures/ is sent, as a picture, kept private", a.status() == 200 && Arrays.equals(a.body(), PNG) && a.header("content-type").equals("image/png")
                    && a.header("cache-control").equals("private, no-cache") && a.header("x-content-type-options").equals("nosniff"));
            for (String p : List.of("/guide", "/guide/01-first", "/guide/pictures/pic.png")) {
                a = s.getNoCookie(p);
                c.check(p + " needs the secret", a.status() == 401 && !has(a.body(), "Hello"));
            }
        } finally {
            s.stop();
        }
        TestServer real = TestServer.start();
        try {
            Answer a = real.get("/guide/02-the-chart");
            Map<String, Object> b = boot(a.text());
            List<Object> ps = parts(b);
            boolean titled = ps.stream().anyMatch(p -> "The chart: placing people".equals(Py.asMap(p).get("title")));
            c.check("the real guide: docs/guide/'s parts, in order, each with its title",
                    a.status() == 200 && "02-the-chart".equals(b.get("part")) && ps.size() >= 10 && "01-opening-and-files".equals(Py.asMap(ps.get(0)).get("name")) && titled);
            String told = PyJson.dumps(b);
            c.check("the real guide says where the guide page is and what the skip link does", told.contains("/guide") && told.contains("Skip to the page"));
            a = real.get("/guide/pictures/chart.webp");
            c.check("the real guide's picture is sent", a.status() == 200 && a.header("content-type").equals("image/webp") && a.body().length > 1000);
            List<String> gone = new java.util.ArrayList<>();
            int pictures = 0;
            for (Object p : ps) {   // each picture a part names is there (2026-12-26: most pointed at a folder the app has not)
                String name = String.valueOf(Py.asMap(p).get("name")), text = java.nio.file.Files.readString(Kit.HOME.resolve("docs/guide/" + name + ".md"));
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("!\\[[^\\]]*\\]\\(([^)\\s]+)").matcher(text);
                while (m.find()) {
                    pictures++;
                    if (!m.group(1).startsWith("pictures/") || real.get("/guide/" + m.group(1)).status() != 200) gone.add(name + ": " + m.group(1));
                }
            }
            c.check("the real guide: every picture its parts name is sent", pictures >= 30 && gone.isEmpty(), pictures + " " + gone);
        } finally {
            real.stop();
            AppFolder.delete(root);
        }
    }

    /** The page's own Markdown reader, run in node: its checks, each as one of ours. */
    public static void guideReader(Checks c) throws Exception {
        Kit.Ran r = Kit.run(List.of("node", Kit.HOME.resolve("src/test/checks/markdown_check.js").toString()), new HashMap<>(), null, 60);
        String[] lines = Py.strip(r.out()).split("\n");
        Map<String, Object> found = Json.object(lines[lines.length - 1]);
        if (found == null) {
            String said = Py.strip(r.out());
            c.check("the Markdown reader's node checks ran (node " + (said.isEmpty() ? "gave nothing" : said.substring(Math.max(0, said.length() - 300))) + ")", false);
            return;
        }
        for (Map.Entry<String, Object> e : found.entrySet()) c.check("the guide's Markdown reader: " + e.getKey(), Boolean.TRUE.equals(e.getValue()));
    }
}
