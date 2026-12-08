package scriptorium;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * The server's routes. Everything but the icons needs the secret; every request must come from this Mac.
 */
public final class App {
    final Config cfg;
    final Rules rules;
    final Pages pages;

    App(Config cfg) throws IOException {
        this.cfg = cfg;
        this.rules = new Rules(cfg.defaults.resolve("storage-rules.json"));
        this.pages = new Pages(cfg.staticDir);
    }

    void handle(Http h, String token) {
        try {
            route(h, token);
        } catch (Exception e) {
            try {
                h.json(500, Map.of("error", "Something went wrong on this Mac: " + e.getClass().getSimpleName()));
            } catch (IOException ignored) {
                h.ex.close();
            }
        }
    }

    private void route(Http h, String token) throws IOException {
        if (!h.hostOk()) {
            h.text(403, "Forbidden");
            return;
        }
        if (h.method.equals("GET") || h.method.equals("HEAD")) get(h, token);
        else if (h.method.equals("POST")) post(h, token);
        else h.text(405, "Not allowed");
    }

    private void get(Http h, String token) throws IOException {
        Path icon = icon(h.path);
        if (icon != null) {   // just the icons: nothing private, and browsers ask for them without the cookie
            h.send(200, Files.readAllBytes(icon), "image/png", Map.of("Cache-Control", "public, max-age=3600"));
            return;
        }
        if (h.path.equals("/") && token.equals(h.query.get("t"))) {   // the link printed at start: remember it in a cookie, then show the stories
            h.send(303, new byte[0], "text/html; charset=utf-8", Map.of("Set-Cookie", "tl=" + token + "; Path=/; HttpOnly; SameSite=Strict", "Location", "/"));
            return;
        }
        if (!h.authed(token)) {
            h.html(401, "<p style='font:16px system-ui;margin:40px'>Open the link that was printed in the terminal when Scriptorium started (it carries a secret, so only you can use it).</p>");
            return;
        }
        if (h.path.equals("/")) {
            Map<String, Object> lib = new LinkedHashMap<>();
            lib.put("name", pages.product);
            lib.put("root", cfg.library.toString());
            lib.put("theme", "");
            lib.put("stories", new ArrayList<>());   // (the stories come in step 2)
            h.html(200, pages.homeWith(lib));
            return;
        }
        h.text(404, "Not found");
    }

    private void post(Http h, String token) throws IOException {
        if (!"1".equals(h.header("X-TL")) || !h.authed(token)) {
            h.json(403, Map.of("error", "Not allowed."));
            return;
        }
        h.json(404, Map.of("error", "Not found."));
    }

    private Path icon(String p) {
        String name = switch (p) {
            case "/favicon.png", "/favicon.ico" -> "favicon.png";
            case "/apple-touch-icon.png" -> "apple-touch-icon.png";
            case "/icon-192.png" -> "icon-192.png";
            case "/icon-512.png" -> "icon-512.png";
            default -> null;
        };
        if (name == null) return null;
        Path f = cfg.staticDir.resolve("icons").resolve(name);
        return Files.isRegularFile(f) ? f : null;
    }
}
