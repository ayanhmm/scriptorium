package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.library.api.Stories;
import scriptorium.pages.api.Pages;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/** The stories screen: "/". */
final class StoriesScreenRoute implements Route {
    private final Pages pages;
    private final Stories stories;
    private final String root;

    StoriesScreenRoute(Pages pages, Stories stories, String root) {
        this.pages = pages;
        this.stories = stories;
        this.root = root;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.equals("/")) return false;
        Map<String, Object> lib = new LinkedHashMap<>();
        lib.put("name", pages.product());
        lib.put("root", root);
        lib.put("theme", "");
        lib.put("stories", stories.list());
        h.html(200, pages.homeWith(lib));
        return true;
    }
}
