package scriptorium.web;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import scriptorium.flags.api.Flags;
import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.pages.api.Pages;

/** Site Settings: "/settings". What the page is told in its address (part, back) is only for the page itself. */
final class SettingsRoute implements Route {
    private final Pages pages;
    private final String writer, root;
    private final Flags flags;

    SettingsRoute(Pages pages, String writer, String root, Flags flags) {
        this.pages = pages;
        this.flags = flags;
        this.writer = writer;
        this.root = root;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.equals("/settings")) return false;
        Map<String, Object> about = new LinkedHashMap<>();
        about.put("name", pages.product());
        about.put("root", root);
        about.put("writer", writer);
        about.put("builtin", flags.builtIns());   // the app's own parts this copy allows (Developer tools)
        h.html(200, pages.settingsWith(about));
        return true;
    }
}
