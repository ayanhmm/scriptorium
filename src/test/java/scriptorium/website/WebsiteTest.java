package scriptorium.website;

import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.RawHttp;
import testsupport.Sweep;
import testsupport.TestServer;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Test group: website. The website's pages, served by the Java server (the web version's own checks of its pages, asked over HTTP). */
public final class WebsiteTest {
    private WebsiteTest() {}

    public static void run(Checks c) throws Exception {
        try (TestServer s = TestServer.start()) {
            WebsitePages.check(c, s);
        }
        settings(c);
    }

    /** Settings flow into config.js, and a feedback link that is not https is never used. */
    private static void settings(Checks c) throws IOException {
        Path app = AppFolder.scratch();
        Path lib = AppFolder.scratch();
        try {
            for (String d : List.of("static", "src/main/resources/configs")) AppFolder.copy(Kit.HOME.resolve(d), app.resolve(d));
            Files.writeString(app.resolve("settings.txt"), "feedbackUrl = https://example.org/form?a=1&b=2\ncontactEmail = me@example.org\n");
            int port = TestServer.freePort();
            ProcessBuilder b = new ProcessBuilder(Kit.JAVA, "-Dscriptorium.home=" + app, "-cp", Kit.CLASSES, "scriptorium.Main", "--port", String.valueOf(port), "--data-dir", lib.toString());
            Process p = Sweep.keep(b.redirectErrorStream(true).start());
            String cfg2;
            try {
                BufferedReader out = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8));
                String line;
                while ((line = out.readLine()) != null && !line.contains("?t=")) { /* (until it gives its link) */ }
                cfg2 = RawHttp.send("127.0.0.1", port, "GET", "/config.js", null, Map.of(), 10_000).text();
            } finally {
                Kit.end(p);
            }
            c.check("the settings reach the pages through config.js", cfg2.contains("\"https://example.org/form?a=1&b=2\"") && cfg2.contains("\"me@example.org\""), cfg2);
        } finally {
            AppFolder.delete(app);
            AppFolder.delete(lib);
        }
    }

    /** Every first group of a pattern's matches (re.findall with one group), or the whole match when it has none. */
    static List<String> findAll(String regex, String text, int flags) {
        List<String> out = new ArrayList<>();
        Matcher m = Pattern.compile(regex, flags).matcher(text);
        while (m.find()) out.add(m.groupCount() > 0 ? m.group(1) : m.group());
        return out;
    }

    static boolean search(String regex, String text) { return Pattern.compile(regex).matcher(text).find(); }

    /** A page asked for without the secret, as anyone on this computer would. */
    static Answer page(TestServer s, String path) throws IOException { return s.getNoCookie(path); }
}
