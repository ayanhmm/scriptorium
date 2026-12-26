package scriptorium.web;

import scriptorium.addons.api.AddOnRoutes;
import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.link.api.SecretLink;
import scriptorium.store.ReadCounter;
import scriptorium.website.api.Website;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Which part answers which request. Everything needs the secret except the icons and the website's pages (nothing
 * private in them).
 */
public final class Router {
    private static final String NEEDS_LINK = "<p style='font:16px system-ui;margin:40px'>Open the link printed in the window Scriptorium runs in (it carries a secret, so only you can use it). <a href='/homepage'>What is Scriptorium?</a></p>";

    static final String RESTARTED = "Scriptorium has another link now than when this page was opened. Open the link printed in the window it runs in once, then try again here: what is on this page is still here.";

    private static final Set<String> EDITS = Set.of("PUT", "DELETE");

    private final SecretLink link;
    private final List<Route> open, reading, writing, editing;
    /** Requests whose body is read a little at a time by the route itself (a backup sent back in): answered before the body is read. */
    private final List<Route> streaming;
    private final AddOnRoutes addOns;
    private final Website website;

    /** open: needs no secret (GET); reading: GET with it; writing: POST with it; editing: PUT and DELETE with it; streaming: POST with it, the body left to the route. */
    Router(SecretLink link, List<Route> open, List<Route> reading, List<Route> writing, List<Route> editing, List<Route> streaming, AddOnRoutes addOns, Website website) {
        this.streaming = streaming;
        this.link = link;
        this.open = open;
        this.reading = reading;
        this.writing = writing;
        this.editing = editing;
        this.addOns = addOns;
        this.website = website;
    }

    /** The request comes with the secret: it is the owner's own browser. */
    boolean knows(Http h) { return h.authed(link.secret()); }

    void route(Http h) throws IOException {
        if (h.method.equals("GET") || h.method.equals("HEAD")) get(h);
        else if (h.method.equals("POST") || (EDITS.contains(h.method) && h.path.startsWith("/api/stories/"))) change(h);
        else h.text(405, "Not allowed");
    }

    private void get(Http h) throws IOException {
        if (first(open, h, null)) return;
        if (!h.authed(link.secret())) {
            if (h.path.startsWith("/api/")) h.json(401, Map.of("error", "Open the link printed in the window Scriptorium runs in."));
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

    private void change(Http h) throws IOException {
        if (!"1".equals(h.header("X-TL")) || !h.authed(link.secret())) {
            // (a page of this site holding an earlier secret, or none: opening the new link once lets it in, and its Save then works)
            h.json(403, Map.of("error", "1".equals(h.header("X-TL")) ? RESTARTED : "Not allowed."));
            return;
        }
        if (h.method.equals("POST") && first(streaming, h, null)) return;
        byte[] raw = h.body(30_000_000);
        if (raw == null) {
            h.json(413, Map.of("error", "Too large."));
            return;
        }
        String body = new String(raw, StandardCharsets.UTF_8);
        if (first(h.method.equals("POST") ? writing : editing, h, body)) return;
        if (h.method.equals("POST") && addOns.route(h, body)) return;   // an add-on's own requests
        h.json(404, Map.of("error", "Not found."));
    }

    private static boolean first(List<Route> routes, Http h, String body) throws IOException {
        for (Route r : routes) if (r.answer(h, body)) return true;
        return false;
    }
}
