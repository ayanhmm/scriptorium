package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.util.Log;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.function.LongSupplier;

/** Every request goes through here: only from this computer, and anything that goes wrong still gets an answer. */
public final class RequestExecutor {
    private final Router router;
    private final RateLimit limit;
    private final SlowRequests slow;

    public RequestExecutor(Router router) { this(router, new RateLimit(RateLimit.DEFAULT_ALL, RateLimit.DEFAULT_HEAVY)); }

    public RequestExecutor(Router router, RateLimit limit) { this(router, limit, new SlowRequests(SlowRequests.DEFAULT_MS)); }

    /** slow: which requests are written to the log as slow (A2). */
    public RequestExecutor(Router router, RateLimit limit, SlowRequests slow) {
        this.router = router;
        this.limit = limit;
        this.slow = slow;
    }

    /** Each request is timed from its arrival to the end of its answer, refused and failed ones too (SlowRequests). */
    public void handle(Http h) {
        long start = slow.start();
        try {
            answer(h);
        } finally {
            slow.ended(start, h.method, h.path, code(h));
        }
    }

    private static int code(Http h) {
        try {
            return h.ex.getResponseCode();
        } catch (RuntimeException e) {
            return -1;
        }
    }

    private void answer(Http h) {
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

    /**
     * (A2, 2026-12-26) Requests that take longer than a limit are written to the log file, one line each:
     * {@code Slow: GET /api/stories 1532 ms (200)}. The limit is server.json's {@code slowRequestMs} (1000 by default; 0 = off).
     * The line goes to the log file only ({@link Log#fileOnly}), so the terminal stays as it was. It names the method, the path
     * without its query (the secret can be in one) and the answer's code; never a body.
     */
    public static final class SlowRequests {
        /** The built-in limit, in milliseconds. */
        public static final long DEFAULT_MS = 1000;
        private final long limitMs;
        private final LongSupplier nanos;

        /** limitMs: the limit (0 or less: nothing is logged). nanos: the clock (System::nanoTime; the checks give one of their own). */
        public SlowRequests(long limitMs, LongSupplier nanos) {
            this.limitMs = limitMs;
            this.nanos = nanos;
        }

        public SlowRequests(long limitMs) { this(limitMs, System::nanoTime); }

        /** The time now, to pass back to {@link #ended}. */
        public long start() { return nanos.getAsLong(); }

        /** A request has ended (answered, refused or failed): one line when it took longer than the limit. code: the answer's code, or -1 when none was sent. */
        public void ended(long start, String method, String path, int code) {
            if (limitMs <= 0) return;
            try {
                long ms = (nanos.getAsLong() - start) / 1_000_000;
                if (ms > limitMs) Log.fileOnly("Slow: " + method + " " + path + " " + ms + " ms (" + (code < 0 ? "no answer" : code) + ")");
            } catch (RuntimeException ignored) {   // a log that can't be written never stops a request
                // (nothing else to do)
            }
        }
    }
}
