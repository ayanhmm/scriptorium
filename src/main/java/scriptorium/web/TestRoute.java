package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.library.api.Stories;
import scriptorium.saving.api.Saving;
import scriptorium.util.Json;

import java.io.IOException;
import java.util.Map;

/**
 * Only for the checks (SCRIPTORIUM_CHECKS=1 as the server starts): POST /api/test/call/&lt;story&gt; {op, …}, one step of a save by
 * itself. With it a check can be another computer that writes a file of its own accord, or holds a save's turn. Never there otherwise.
 */
final class TestRoute implements Route {
    private static final boolean ON = "1".equals(System.getenv("SCRIPTORIUM_CHECKS"));
    private static final String AT = "/api/test/call/";

    private final Stories stories;
    private final Saving saving;

    TestRoute(Stories stories, Saving saving) {
        this.stories = stories;
        this.saving = saving;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (ON && h.path.equals("/api/test/fail")) throw new IllegalStateException("the checks asked for an unexpected error");   // (the log's checks: an error the server didn't expect)
        if (!ON || !h.path.startsWith(AT)) return false;
        String folder = Named.story(stories, h, AT);
        Map<String, Object> m = Json.object(body);
        if (folder == null || m == null) h.json(400, Map.of("ok", false, "error", "Bad request."));
        else h.json(200, saving.call(folder, m));
        return true;
    }
}
