package scriptorium.web;

import scriptorium.flags.api.Flags;
import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.library.api.Stories;
import scriptorium.pages.api.Pages;
import scriptorium.util.Texts;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** The stories screen: "/". With one add-on on its own (item 30), "/" opens that add-on's view on the story changed last, or on a new example story when there is none. */
final class StoriesScreenRoute implements Route {
    private final Pages pages;
    private final Stories stories;
    private final String writer, root;
    private final Flags flags;

    StoriesScreenRoute(Pages pages, Stories stories, String writer, String root, Flags flags) {
        this.pages = pages;
        this.flags = flags;
        this.stories = stories;
        this.writer = writer;
        this.root = root;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.equals("/")) return false;
        String alone = pages.aloneView();
        if (alone != null) {
            List<Map<String, Object>> all = stories.list();
            String folder = all.isEmpty() ? stories.create("Example story", true) : (String) all.get(0).get("folder");
            h.send(302, new byte[0], "text/plain", Map.of("Location", "/story/" + Texts.quote(folder) + "/" + Texts.quote(alone)));
            return true;
        }
        Map<String, Object> lib = new LinkedHashMap<>();
        lib.put("name", pages.product());
        lib.put("root", root);
        lib.put("writer", writer);
        lib.put("builtin", flags.builtIns());   // the app's own parts this copy allows (Developer tools)
        lib.put("theme", "");
        lib.put("stories", stories.list());
        h.html(200, pages.homeWith(lib));
        return true;
    }
}
