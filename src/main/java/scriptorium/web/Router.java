package scriptorium.web;

import scriptorium.addons.api.AddOnRoutes;
import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.store.ReadCounter;
import scriptorium.website.api.Website;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

/**
 * Which part answers which request. Everything needs the secret except the icons and the website's pages (nothing
 * private in them).
 */
public final class Router {
    private static final String NEEDS_LINK = "<p style='font:16px system-ui;margin:40px'>Open the link that was printed in the terminal when Scriptorium started (it carries a secret, so only you can use it). <a href='/homepage'>What is Scriptorium?</a></p>";

    private final String token;
    private final List<Route> open, reading, writing;
    private final AddOnRoutes addOns;
    private final Website website;

    /** open: needs no secret (GET); reading: GET with it; writing: POST with it. */
    Router(String token, List<Route> open, List<Route> reading, List<Route> writing, AddOnRoutes addOns, Website website) {
        this.token = token;
        this.open = open;
        this.reading = reading;
        this.writing = writing;
        this.addOns = addOns;
        this.website = website;
    }

    void route(Http h) throws IOException {
        if (h.method.equals("GET") || h.method.equals("HEAD")) get(h);
        else if (h.method.equals("POST")) post(h);
        else h.text(405, "Not allowed");
    }

    private void get(Http h) throws IOException {
        if (first(open, h, null)) return;
        if (!h.authed(token)) {
            if (h.path.startsWith("/api/")) h.json(401, Map.of("error", "Open the link that was printed in the terminal when Scriptorium started."));
            else h.html(401, NEEDS_LINK);
            return;
        }
        if (ReadCounter.SHOWN && h.path.equals("/api/test/reads")) {
            h.json(200, Map.of("reads", ReadCounter.soFar()));
            return;
        }
        if (first(reading, h, null)) return;
        if (addOns.route(h, null)) return;   // an add-on's own addresses
        h.html(404, website.notFound());
    }

    private void post(Http h) throws IOException {
        if (!"1".equals(h.header("X-TL")) || !h.authed(token)) {
            h.json(403, Map.of("error", "Not allowed."));
            return;
        }
        byte[] raw = h.body(30_000_000);
        if (raw == null) {
            h.json(413, Map.of("error", "Too large."));
            return;
        }
        String body = new String(raw, StandardCharsets.UTF_8);
        if (first(writing, h, body)) return;
        if (addOns.route(h, body)) return;   // an add-on's own requests
        h.json(404, Map.of("error", "Not found."));
    }

    private static boolean first(List<Route> routes, Http h, String body) throws IOException {
        for (Route r : routes) if (r.answer(h, body)) return true;
        return false;
    }
}
