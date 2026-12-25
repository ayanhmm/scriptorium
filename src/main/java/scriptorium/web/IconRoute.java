package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.pages.api.Pages;

import java.io.IOException;
import java.util.Map;

/** Just the icons: nothing private, and browsers ask for them without the cookie. */
final class IconRoute implements Route {
    private final Pages pages;

    IconRoute(Pages pages) { this.pages = pages; }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        String name = switch (h.path) {
            case "/favicon.png", "/favicon.ico" -> "favicon.png";
            case "/apple-touch-icon.png" -> "apple-touch-icon.png";
            case "/icon-192.png" -> "icon-192.png";
            case "/icon-512.png" -> "icon-512.png";
            default -> null;
        };
        byte[] icon = name == null ? null : pages.icon(name);
        if (icon == null) return false;
        h.send(200, icon, "image/png", Map.of("Cache-Control", "public, max-age=3600"));
        return true;
    }
}
