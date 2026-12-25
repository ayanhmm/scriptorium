package scriptorium.web;

import scriptorium.config.Config;
import testsupport.Checks;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** Test group: ratelimit. Requests per caller per minute: under the limit through, over it refused with a wait; 0 = no limit; heavy work counted apart. */
public final class RateLimitTest {
    private RateLimitTest() {}

    public static void run(Checks c) throws IOException {
        RateLimit l = new RateLimit(30, 3);
        boolean through = true;
        for (int i = 0; i < 30; i++) through &= l.check("a", "GET", "/api/stories") == null;
        c.check("#13 under the limit every request is let through", through);
        RateLimit.Refusal no = l.check("a", "GET", "/api/stories");
        c.check("#13 over the limit the request is refused", no != null);
        c.check("#13 a refusal says how many seconds to wait (Retry-After)", no != null && no.retryAfterSeconds() >= 1 && no.retryAfterSeconds() <= 60, no);
        c.check("#13 a refusal is a plain sentence that says nothing was changed", no != null && no.message().startsWith("Too many requests in one minute") && no.message().contains("Nothing was changed"), no);
        c.check("#13 each caller has a count of its own", l.check("b", "GET", "/api/stories") == null);
        RateLimit h = new RateLimit(1000, 3);
        for (int i = 0; i < 3; i++) h.check("a", "POST", "/api/viewable/x");
        c.check("#13 heavy work has a lower limit", h.check("a", "POST", "/api/viewable/x") != null && h.check("a", "GET", "/api/stories") == null);
        c.check("#13 story pages, whole-story reads, copies, restores and backups are heavy", RateLimit.isHeavy("GET", "/story/x/scenes") && RateLimit.isHeavy("GET", "/api/stories/x")
                && !RateLimit.isHeavy("GET", "/api/stories/x/chapters") && RateLimit.isHeavy("POST", "/api/stories/x/backups/b/restore") && RateLimit.isHeavy("POST", "/api/backup-all") && !RateLimit.isHeavy("POST", "/api/stories/x/draft"));
        RateLimit draft = new RateLimit(1, 1);
        for (int i = 0; i < 5; i++) draft.check("a", "GET", "/api/stories");
        c.check("#13 a page that opens is always given its unsaved edits back", draft.check("a", "GET", "/api/stories/x/drafts/d1") == null && draft.check("a", "POST", "/api/stories/x/drafts/d1") != null);
        RateLimit off = new RateLimit(0, 0);
        boolean none = true;
        for (int i = 0; i < 500; i++) none &= off.check("a", "POST", "/api/viewable/x") == null;
        c.check("#13 0 means no limit", none);
        Path dir = Files.createTempDirectory("scriptorium-limit-check-");
        Path settings = dir.resolve("settings.txt");
        Files.writeString(settings, "requestsPerMinute = 500\nheavyRequestsPerMinute = lots\n");
        Config cfg = new Config(dir, dir.resolve("user-data"), settings);
        c.check("#13 the limits are settings", cfg.requestsPerMinute == 500 && cfg.heavyRequestsPerMinute == -1);
        c.check("#13 a limit that is not a whole number is ignored with a note", cfg.notes.stream().anyMatch(n -> n.contains("heavyRequestsPerMinute ignored")), cfg.notes);
        String page = Files.readString(Path.of("static/page/js/core/opening.js"));
        String html = Files.readString(Path.of("static/page/page.html"));
        c.check("#13 the retry is inside the story page's own script (it tells the error box, which is there)", html.indexOf("js/core/opening.js") < html.indexOf("js/shell/ask-again.js") && html.contains("js/shell/ask-again.js"));
        c.check("#13 Home, the feature flags and the map's symbols wait and ask again too", Files.readString(Path.of("static/home.html")).contains("fetchKept('/api/stories'")
                && Files.readString(Path.of("static/page/settings/feature-flags.js")).contains("fetchKept('/api/feature-flags'") && Files.readString(Path.of("user-additional-features/maps/page/symbols.js")).contains("fetchKept('/api/maps/symbols'"));
        c.check("#13 the page waits and asks again on 429, keeping what was typed", Files.readString(Path.of("static/page/js/shell/ask-again.js")).contains("r.status !== 429") && page.contains("fetchKept(STORY_AT"));
    }
}
