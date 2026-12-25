package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.http.Route;

import java.io.IOException;
import java.util.Map;

/** The link printed at start: the secret is remembered in a cookie, then the stories are shown. */
final class SecretLinkRoute implements Route {
    private final String token;

    SecretLinkRoute(String token) { this.token = token; }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.equals("/") || !token.equals(h.query.get("t"))) return false;
        h.send(303, new byte[0], "text/html; charset=utf-8", Map.of("Set-Cookie", h.cookieName() + "=" + token + "; Path=/; HttpOnly; SameSite=Strict", "Location", "/"));
        return true;
    }
}
