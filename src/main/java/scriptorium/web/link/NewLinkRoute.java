package scriptorium.web.link;

import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.link.api.SecretLink;

import java.io.IOException;
import java.util.Map;

/**
 * Site Settings ▸ Storage ▸ Make a new link: POST /api/link/new. The link before it stops working at once; the browser
 * that asked goes on (it gets the new secret in its cookie). The answer never holds the link: it is printed in the
 * start window, as at the start.
 */
public final class NewLinkRoute implements Route {
    private final SecretLink link;

    public NewLinkRoute(SecretLink link) { this.link = link; }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.equals("/api/link/new")) return false;
        String secret;
        try {
            secret = link.renew();
        } catch (IOException e) {
            h.json(500, Map.of("ok", false, "error", "The new link could not be kept, so the old one still works. Is the disk full?"));
            return true;
        }
        System.out.println("A new link was made; the old one no longer works: " + SecretLinkRoute.address(h.ex.getLocalAddress().getPort(), secret));
        System.out.flush();
        h.send(200, "{\"ok\": true}".getBytes(java.nio.charset.StandardCharsets.UTF_8), "application/json; charset=utf-8", Map.of("Set-Cookie", SecretLinkRoute.cookie(h, secret)));
        return true;
    }
}
