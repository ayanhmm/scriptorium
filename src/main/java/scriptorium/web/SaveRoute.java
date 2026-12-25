package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.library.api.Stories;
import scriptorium.saving.api.Saving;
import scriptorium.util.Json;

import java.io.IOException;
import java.util.Map;

/** One small request while the page saves, file by file: /api/call/&lt;story&gt;. */
final class SaveRoute implements Route {
    private final Stories stories;
    private final Saving saving;

    SaveRoute(Stories stories, Saving saving) {
        this.stories = stories;
        this.saving = saving;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.startsWith("/api/call/")) return false;
        String folder = Named.story(stories, h, "/api/call/");
        Map<String, Object> m = Json.object(body);
        if (folder == null || m == null) {
            h.json(400, Map.of("ok", false, "error", "Bad request."));
            return true;
        }
        h.json(200, saving.call(folder, m));
        return true;
    }
}
