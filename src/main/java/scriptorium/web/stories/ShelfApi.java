package scriptorium.web.stories;

import scriptorium.http.Http;
import scriptorium.http.Reply;
import scriptorium.http.Route;
import scriptorium.library.api.Shelf;
import scriptorium.util.Json;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The stories themselves: POST /api/stories {title, demo} makes one ({open: its folder}); PUT /api/stories/&lt;story&gt; {title}
 * renames it, POST …/copy copies it, DELETE moves it to the Trash.
 */
public final class ShelfApi implements Route {
    private final Shelf shelf;

    public ShelfApi(Shelf shelf) { this.shelf = shelf; }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        List<String> parts = Address.parts(h);
        String what = parts == null || body == null ? null : what(h.method, parts);
        if (what == null) return false;
        Map<String, Object> asked = body.isEmpty() ? Map.of() : Json.object(body), m = asked == null ? null : new LinkedHashMap<>(asked);
        if (m != null) {
            m.put("type", what);
            if (!parts.isEmpty()) m.put("folder", parts.get(0));
        }
        Reply r = shelf.ask(m);
        h.json(r.status(), r.body());
        return true;
    }

    private static String what(String method, List<String> parts) {
        if (method.equals("POST")) return parts.isEmpty() ? "new" : parts.size() == 2 && parts.get(1).equals("copy") ? "duplicate" : null;
        return parts.size() != 1 ? null : method.equals("PUT") ? "rename" : method.equals("DELETE") ? "delete" : null;
    }
}
