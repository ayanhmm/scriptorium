package scriptorium.web;

import scriptorium.http.Http;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;

/** Every request goes through here: only from this computer, and anything that goes wrong still gets an answer. */
public final class RequestExecutor {
    private final Router router;

    public RequestExecutor(Router router) { this.router = router; }

    public void handle(Http h) {
        try {
            if (!h.hostOk()) h.text(403, "Forbidden");
            else router.route(h);
        } catch (OutOfMemoryError e) {   // review 2026-12-09 #6: a story too large for the memory this server may use gets an answer, never a request left hanging
            answerOrClose(h, 507, "This story is too large for the memory Scriptorium may use on this computer. Nothing was changed.");
        } catch (Exception | StackOverflowError e) {
            answerOrClose(h, 500, "Something went wrong on this computer: " + e.getClass().getSimpleName());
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
