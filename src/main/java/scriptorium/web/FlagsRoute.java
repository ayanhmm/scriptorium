package scriptorium.web;

import scriptorium.flags.api.Flags;
import scriptorium.http.Http;
import scriptorium.http.Reply;
import scriptorium.http.Route;
import scriptorium.util.Json;

import java.io.IOException;

/** Site Settings ▸ Feature flags: /api/feature-flags (GET: the switches; POST: move one). */
final class FlagsRoute implements Route {
    private final Flags flags;

    FlagsRoute(Flags flags) { this.flags = flags; }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.equals("/api/feature-flags")) return false;
        Reply r = body == null ? Reply.ok(flags.list()) : flags.change(Json.object(body));
        h.json(r.status(), r.body());
        return true;
    }
}
