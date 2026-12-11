package scriptorium;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * The pages, put together once when the server starts: the story page from its parts (static/page/page.html with each
 * {@code <!--#include part-->} line replaced by that part), and the stories screen with the guide for AI agents in it.
 * The parts are small files to edit; the page they make is one page.
 */
public final class Pages {
    private static final Pattern INCLUDE = Pattern.compile("<!--#include ([\\w./-]+)-->\n");
    public static final String ICON_LINKS = "<link rel=\"icon\" type=\"image/png\" href=\"/favicon.png\"><link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">";

    /** The story page (with __SERVER__ and __DATA__ still to fill), the stories screen (with <!--__BOOT__--> to fill), the guide for AI agents, the product's name. */
    public final String storyPage, home, aiGuide, product;
    private final AddOns addOns;

    Pages(Path staticDir, AddOns addOns) throws IOException {
        this.addOns = addOns;
        Path pageDir = staticDir.resolve("page");
        String html = read(pageDir.resolve("page.html"));
        TreeSet<String> listed = new TreeSet<>();
        Matcher m = INCLUDE.matcher(html);
        StringBuilder out = new StringBuilder(), styles = new StringBuilder();
        while (m.find()) {
            String part = m.group(1);
            Path f = pageDir.resolve(part).normalize();
            if (!f.startsWith(pageDir) || !Files.isRegularFile(f)) throw new IOException("page/page.html includes " + part + ", which is not a file in page/");
            String text = read(f);
            if (!text.endsWith("\n")) throw new IOException("page/" + part + " must end with a line break");
            listed.add(part);
            if (part.endsWith(".css")) styles.append(text);
            m.appendReplacement(out, Matcher.quoteReplacement(text));
        }
        m.appendTail(out);
        for (String kind : List.of("css", "js")) {   // a part that is not in the page would silently do nothing
            for (String rel : parts(pageDir, kind)) {
                if (!listed.contains(rel)) throw new IOException("page/" + rel + " is not included by page/page.html");
            }
        }
        storyPage = addOns.intoPage(out.toString());   // each installed add-on's parts in their places
        String css = styles.toString().replaceAll("/\\*[\\s\\S]*?\\*/", "");   // a stray or unclosed rule breaks every rule after it
        if (count(css, '{') != count(css, '}')) throw new IOException("the braces of the page's stylesheet (page/css/) do not balance");
        Matcher name = Pattern.compile("var APP_NAME = '([^']+)'").matcher(storyPage);
        product = name.find() ? name.group(1) : "Scriptorium";
        aiGuide = read(pageDir.resolve("ai-guide.md")).strip() + "\n";
        String h = read(staticDir.resolve("home.html"));
        int sv = storyPage.indexOf("__SERVER__"), dt = storyPage.indexOf("__DATA__");
        if (sv < 0 || dt < 0 || storyPage.indexOf("__SERVER__", sv + 1) >= 0 || storyPage.indexOf("__DATA__", dt + 1) >= 0) throw new IOException("the story page needs one __SERVER__ and one __DATA__");
        if (h.split("<!--__AIGUIDE__-->", -1).length != 2 || aiGuide.toLowerCase().contains("</script")) throw new IOException("home.html needs one <!--__AIGUIDE__--> slot, and the guide may not hold </script");
        home = h.replace("<!--__AIGUIDE__-->", aiGuide);
    }

    /** The stories screen with its data: every "<" in the data escaped, so a title like <!--<script> can never end the script early. */
    public String homeWith(Map<String, Object> lib) {
        Map<String, Object> on = new java.util.LinkedHashMap<>();
        for (String id : addOns.installed.keySet()) on.put(id, true);
        String boot = ICON_LINKS + "<script>window.__LIB=" + Json.write(lib) + ";window.__TL_SERVER={};window.__ADDONS=" + Json.write(on) + ";</script>";   // (the add-ons installed: the stories screen asks before a place of theirs)
        return home.replace("<!--__BOOT__-->", boot);
    }

    /** The story page with the story in it; server: what the page needs to talk to this server (null: a read-only copy, with no server and no tab icon). */
    public String storyWith(Object data, Map<String, Object> server) {
        String page = storyPage;
        if (server != null) page = page.replaceFirst("</head>", Matcher.quoteReplacement(ICON_LINKS + "</head>"));
        int a = page.indexOf("__SERVER__"), b = page.indexOf("__DATA__");   // filled in one pass, by place (review 2026-12-09 #17: a folder or writer named "…__DATA__…" was filled again)
        String sv = server == null ? "null" : Json.write(server), dt = Json.write(data, false);
        if (a < b) return page.substring(0, a) + sv + page.substring(a + "__SERVER__".length(), b) + dt + page.substring(b + "__DATA__".length());
        return page.substring(0, b) + dt + page.substring(b + "__DATA__".length(), a) + sv + page.substring(a + "__SERVER__".length());
    }

    /** The .css or .js files anywhere under page/css/ or page/js/, as page.html names them. */
    private static List<String> parts(Path pageDir, String kind) throws IOException {
        try (Stream<Path> all = Files.walk(pageDir.resolve(kind))) {
            return all.filter(p -> p.getFileName().toString().endsWith("." + kind)).map(p -> pageDir.relativize(p).toString()).sorted().toList();
        }
    }

    static String read(Path p) throws IOException { return Files.readString(p, StandardCharsets.UTF_8); }

    private static int count(String s, char c) {
        int n = 0;
        for (int i = 0; i < s.length(); i++) if (s.charAt(i) == c) n++;
        return n;
    }
}
