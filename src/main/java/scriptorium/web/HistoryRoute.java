package scriptorium.web;

import scriptorium.history.api.History;
import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.library.api.Stories;
import scriptorium.util.Json;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/** Earlier versions of a story's pieces, for the History window: /api/versions/&lt;story&gt; and /api/version/&lt;story&gt;. */
final class HistoryRoute implements Route {
    private final Stories stories;
    private final History history;

    HistoryRoute(Stories stories, History history) {
        this.stories = stories;
        this.history = history;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.startsWith("/api/versions/") && !h.path.startsWith("/api/version/")) return false;
        boolean one = h.path.startsWith("/api/version/");
        String folder = Named.story(stories, h, one ? "/api/version/" : "/api/versions/");
        Map<String, Object> m = Json.object(body);
        if (m == null) m = Map.of();
        if (folder == null) {
            h.json(404, Map.of("error", "No such story."));
            return true;
        }
        Map<String, Object> r = new LinkedHashMap<>();
        if (one) r.put("text", history.version(stories.path(folder), m.get("path"), m.get("name")));
        else r.put("versions", history.versionList(stories.path(folder), m.get("paths")));
        h.json(200, r);
        return true;
    }
}
