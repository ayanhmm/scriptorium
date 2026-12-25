package scriptorium.web;

import java.util.HashMap;
import java.util.Map;

/**
 * How often one caller may ask, counted per minute (as in Pixel Studios): all requests, and a lower number for heavy
 * work (a read-only copy, putting back a saved version, a backup of everything, reading a whole story or opening a
 * story page). The numbers are settings (requestsPerMinute, heavyRequestsPerMinute; 0 = no limit) and are far above
 * what one person's browser does, autosave and all. Over the limit the answer is 429 with Retry-After: the page keeps
 * what was typed and tries again then, so nothing is lost.
 */
public final class RateLimit {
    private static final long MINUTE_MS = 60_000;
    /** The numbers used when no setting gives one. */
    public static final long DEFAULT_ALL = 100_000, DEFAULT_HEAVY = 10_000;

    private final long most, mostHeavy;
    /** For each count: when its minute began, and how many requests it has had. */
    private final Map<String, long[]> minutes = new HashMap<>();

    public RateLimit(long most, long mostHeavy) {
        this.most = Math.max(0, most);
        this.mostHeavy = Math.max(0, mostHeavy);
    }

    /** Why a request is refused, and in how many seconds the minute is over. */
    public record Refusal(String message, long retryAfterSeconds) {}

    /** Null lets the request through; else the refusal. */
    public synchronized Refusal check(String caller, String method, String path) {
        if (givesDraftBack(method, path)) return null;
        long now = System.nanoTime() / 1_000_000;
        if (minutes.size() > 1000) minutes.values().removeIf(m -> now - m[0] >= MINUTE_MS);
        if (isHeavy(method, path)) {
            long wait = over("heavy " + caller, mostHeavy, now);
            if (wait > 0) return refusal(mostHeavy, "heavy requests (copies, backups, whole-story reads)", wait);
        }
        long wait = over(caller, most, now);
        return wait > 0 ? refusal(most, "requests", wait) : null;
    }

    /** A page that opens asks for its unsaved edits once, and shows the story without them if it gets no answer: never refused. */
    static boolean givesDraftBack(String method, String path) {
        return method.equals("GET") && path.startsWith("/api/stories/") && path.contains("/drafts/");
    }

    /** The heavy work: whole-story reads, story pages, read-only copies, putting a version back and backups. */
    static boolean isHeavy(String method, String path) {
        if (method.equals("GET") || method.equals("HEAD")) {
            if (path.startsWith("/story/")) return true;
            if (path.startsWith("/api/stories/")) return path.indexOf('/', "/api/stories/".length()) < 0;   // a whole story's overview
            return path.startsWith("/api/backup");
        }
        return path.startsWith("/api/viewable/") || path.startsWith("/api/backup") || path.endsWith("/restore");
    }

    /** 0 while under the limit; else the milliseconds left in this minute. */
    private long over(String key, long limit, long now) {
        if (limit == 0) return 0;
        long[] m = minutes.get(key);
        if (m == null || now - m[0] >= MINUTE_MS) minutes.put(key, m = new long[] {now, 0});
        return ++m[1] > limit ? Math.max(1, MINUTE_MS - (now - m[0])) : 0;
    }

    private static Refusal refusal(long limit, String what, long waitMs) {
        long seconds = Math.max(1, (waitMs + 999) / 1000);
        return new Refusal("Too many " + what + " in one minute (the limit is " + limit + "). Nothing was changed: wait " + seconds + " seconds and try again.", seconds);
    }
}
