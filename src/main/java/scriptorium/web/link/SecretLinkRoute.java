package scriptorium.web.link;

import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.link.api.SecretLink;

import java.io.IOException;
import java.util.Map;

/** The link printed at start: the secret is remembered in a cookie, then the stories are shown. */
public final class SecretLinkRoute implements Route {
    private final SecretLink link;

    public SecretLinkRoute(SecretLink link) { this.link = link; }

    /** The whole link, as it is printed in the start window. */
    public static String address(int port, String secret) { return "http://" + Http.SITE_HOST + ":" + port + "/?t=" + secret; }

    static String cookie(Http h, String secret) { return h.cookieName() + "=" + secret + "; Path=/; HttpOnly; SameSite=Strict"; }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        String secret = link.secret();
        if (!h.path.equals("/") || !secret.equals(h.query.get("t"))) return false;
        h.send(303, new byte[0], "text/html; charset=utf-8", Map.of("Set-Cookie", cookie(h, secret), "Location", "/"));
        return true;
    }
}
