package scriptorium.web;

import testsupport.AppFolder;
import testsupport.Answer;
import testsupport.Checks;
import testsupport.TestServer;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: limit. The request limit on a running server, set low by the owner's server.json. What comes without the secret never
 * uses up the owner's number, a page is always given its unsaved edits back, and a refusal says when to ask again.
 */
public final class LimitTest {
    private LimitTest() {}

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        writeLayout4(lib.resolve("tale"), story());
        writeJson(lib.resolve(".settings").resolve("configs").resolve("server.json"), Map.of("requestsPerMinute", 25L));
        TestServer s = TestServer.start(lib);
        try {
            Answer a = s.req("POST", "/api/stories/tale/people", Map.of(), Map.of("X-TL", "1"), false, null);
            c.check("a page without the secret now in force is told how to go on, not only that it is not allowed", a.status() == 403 && a.text().contains("another link now than when this page was opened"));
            List<Integer> without = new ArrayList<>();
            for (int i = 0; i < 40; i++) without.add(s.getNoCookie("/favicon.png").status());
            c.check("what comes without the secret is limited too", without.get(0) == 200 && without.get(39) == 429, without);
            c.check("and never uses up the owner's own number", s.get("/api/stories").status() == 200);
            Answer last = null;
            for (int i = 0; i < 30; i++) last = s.get("/api/stories");
            int after = retryAfter(last);
            c.check("over the limit the answer is 429, with Retry-After and a plain sentence", last.status() == 429 && 1 <= after && after <= 60
                    && new String(last.body(), StandardCharsets.UTF_8).contains("Nothing was changed"), last.status() + " " + last.headers());
            c.check("a page that opens is never refused its unsaved edits (here there are none: 404, not 429)", s.get("/api/stories/tale/drafts/0123456789abcdef").status() == 404);
        } finally {
            s.stop();
            AppFolder.delete(lib);
        }
    }

    /** int(hd.get("retry-after", 0)); 0 when it isn't a number. */
    private static int retryAfter(Answer a) {
        try {
            return Integer.parseInt(a.header("retry-after").strip());
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
