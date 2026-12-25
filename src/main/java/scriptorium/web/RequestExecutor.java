package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.util.Log;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;

/** Every request goes through here: only from this computer, and anything that goes wrong still gets an answer. */
public final class RequestExecutor {
    private final Router router;
    private final RateLimit limit;

    public RequestExecutor(Router router) { this(router, new RateLimit(RateLimit.DEFAULT_ALL, RateLimit.DEFAULT_HEAVY)); }

    public RequestExecutor(Router router, RateLimit limit) {
        this.router = router;
        this.limit = limit;
    }

    public void handle(Http h) {
        try {
            RateLimit.Refusal no;
            if (!h.hostOk()) h.text(403, "Forbidden");
            else if ((no = limit.check(caller(h), h.method, h.path)) != null) refuse(h, no);
            else router.route(h);
        } catch (OutOfMemoryError e) {   // review 2026-12-09 #6: a story too large for the memory this server may use gets an answer, never a request left hanging
            Log.warn("Out of memory answering " + h.method + " " + h.path);
            answerOrClose(h, 507, "This story is too large for the memory Scriptorium may use on this computer. Nothing was changed.");
        } catch (Exception | StackOverflowError e) {
            Log.error("Unexpected error answering " + h.method + " " + h.path, e);   // the path only (h.path has no query: the secret can be in one), never the body
            answerOrClose(h, 500, "Something went wrong on this computer: " + e.getClass().getSimpleName());
        }
    }

    /** Who is asking: the address it came from (always this computer), and whether it holds the secret. What comes without it (another website's page, a stray program) never uses up the owner's own number. */
    private String caller(Http h) {
        var a = h.ex.getRemoteAddress();
        return (a == null || a.getAddress() == null ? "?" : a.getAddress().getHostAddress()) + (router.knows(h) ? "" : " without the secret");
    }

    /** 429, with Retry-After and a plain sentence (JSON for /api/, text for the rest). The request body is dropped first. */
    private static void refuse(Http h, RateLimit.Refusal no) throws IOException {
        drain(h);
        h.ex.getResponseHeaders().set("Retry-After", String.valueOf(no.retryAfterSeconds()));
        if (h.path.startsWith("/api/")) h.json(429, Map.of("error", no.message(), "retryAfter", no.retryAfterSeconds()));
        else h.text(429, no.message());
    }

    private static void drain(Http h) {
        try (InputStream in = h.ex.getRequestBody()) {
            byte[] sink = new byte[8192];
            while (in.read(sink) >= 0) { /* dropped */ }
        } catch (IOException ignored) {
            // (already read)
        }
    }

    private static void answerOrClose(Http h, int code, String msg) {
        try {
            try (InputStream in = h.ex.getRequestBody()) {   // what is left of the request is read and dropped first (kept nowhere): answering while the browser is still sending would reach it as a broken connection
                byte[] sink = new byte[8192];
                while (in.read(sink) >= 0) { /* dropped */ }
            } catch (IOException ignored) {
                // (already read)
            }
            h.json(code, Map.of("error", msg));
        } catch (Throwable ignored) {   // (the answer was already under way, or there is no memory left even for it: the request is closed)
            h.ex.close();
        }
    }
}
