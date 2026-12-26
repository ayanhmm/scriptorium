package scriptorium.web;

import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.TestServer;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: access. Reading the pages without sight or a mouse (item 8, after Pixel Studios' page-access.js). Every page starts
 * with the skip link ("Skip to the page") as Tab's first stop: the stories screen, a story's page, Site Settings and the website's
 * pages (/homepage, /privacy, /import, the 404 page); the app's pages carry the script that moves the focus and names the open
 * windows, and each website page has the main part (id="main") the link leads to.
 */
public final class AccessTest {
    private AccessTest() {}

    private static String skip(String target) { return "<a class=\"skip-link\" href=\"#" + target + "\">Skip to the page</a>"; }

    private static final Pattern TAG = Pattern.compile("<(?!script|/script)[^>]+>[^<]*(?:</a>)?");

    /** The first tag after &lt;body …&gt; (scripts that only set a class are passed over); "" when there is none. */
    static String firstInBody(String html) {
        int body = html.indexOf("<body");
        if (body < 0) return "";
        String rest = html.substring(body);
        int end = rest.indexOf('>');
        if (end < 0) return "";
        Matcher m = TAG.matcher(rest.substring(end + 1));
        return m.find() ? m.group() : "";
    }

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        try {
            writeLayout4(lib.resolve("tale"), story());
            try (TestServer s = TestServer.start(lib)) {
                for (Map.Entry<String, String> e : List.of(Map.entry("/", "main"), Map.entry("/settings", "main"), Map.entry("/story/tale/chart", "app"), Map.entry("/story/tale/scenes", "app"))) {
                    String path = e.getKey();
                    Answer a = s.get(path);
                    String html = a.text();
                    c.check(path + ": the skip link is the first thing on the page", a.status() == 200 && firstInBody(html).startsWith(skip(e.getValue())), firstInBody(html));
                    c.check(path + ": its script moves the focus to the page and names the open windows by their heading", html.contains("function skipToPage") && html.contains("aria-labelledby") && html.contains(".skip-link:focus"));
                }
                for (String path : List.of("/homepage", "/privacy", "/import", "/no-such-page")) {
                    // (an unknown address shows the 404 page only to the browser with the secret)
                    String html = path.equals("/no-such-page") ? s.get(path).text() : s.getNoCookie(path).text();
                    c.check(path + ": the skip link comes first and leads to the main part", firstInBody(html).startsWith(skip("main")) && html.contains("<main id=\"main\" tabindex=\"-1\">") && html.contains(".skip-link:focus"), firstInBody(html));
                }
                String html = s.get("/story/tale/chart").text();
                c.check("a story page's tab title says the page, then the story (Scenes · <story>)", html.contains("page ? page + ' · ' : ''") && html.contains("function pageName()"));
            }
        } finally {
            AppFolder.delete(lib);
        }
    }
}
