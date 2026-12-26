package scriptorium.web;

import scriptorium.fields.StoryFields;
import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.library.api.Stories;
import scriptorium.pages.api.Pages;
import scriptorium.util.Json;

import java.io.IOException;
import java.util.Map;

/** A viewable application copy of what the page holds now (nothing is written to the folder): /api/viewable/&lt;story&gt;. */
final class ViewableRoute implements Route {
    private final Stories stories;
    private final Pages pages;

    ViewableRoute(Stories stories, Pages pages) {
        this.stories = stories;
        this.pages = pages;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.startsWith("/api/viewable/")) return false;
        String folder = Named.story(stories, h, "/api/viewable/");
        Map<String, Object> o = folder == null ? null : Json.object(body);
        if (o == null || Json.list(o.get(StoryFields.MOMENTS)) == null) {
            h.json(400, Map.of("error", "That could not be made into a viewable copy."));
            return true;
        }
        h.html(200, pages.copyWith(o));
        return true;
    }
}
