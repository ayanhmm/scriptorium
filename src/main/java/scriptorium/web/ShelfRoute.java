package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.http.Reply;
import scriptorium.http.Route;
import scriptorium.library.api.Shelf;
import scriptorium.util.Json;

import java.io.IOException;

/** The stories screen's requests: /api/library. */
final class ShelfRoute implements Route {
    private final Shelf shelf;

    ShelfRoute(Shelf shelf) { this.shelf = shelf; }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.equals("/api/library")) return false;
        Reply r = shelf.ask(Json.object(body));
        h.json(r.status(), r.body());
        return true;
    }
}
