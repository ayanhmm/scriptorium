package scriptorium;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The server's routes. Everything needs the secret except the icons and the website's pages (nothing private in them);
 * every request must come from this Mac.
 */
public final class App {
    final Config cfg;
    final Rules rules;
    final AddOns addOns;
    final Pages pages;
    final Versions versions;
    final Library lib;
    final Store store;
    final Site site;
    final String writer;   // this Mac's user, saved with each change so people sharing a story see who changed what
    final String demo;   // the example story's names (defaults/demo-story.json), for New story with the box ticked

    App(Config cfg) throws IOException {
        this.cfg = cfg;
        this.rules = new Rules(cfg.defaults.resolve("storage-rules.json"));
        this.addOns = new AddOns(cfg.addOnsDir);
        this.versions = new Versions(rules);
        this.lib = new Library(cfg.library, rules, versions);
        this.store = new Store(lib, addOns);
        this.writer = macUser();
        this.demo = Disk.readText(cfg.defaults.resolve("demo-story.json"));
        lib.migrateLegacy();   // one story kept directly in the stories folder (the layout before there were several) gets a folder of its own
        for (AddOns.AddOn a : new java.util.ArrayList<>(addOns.installed.values())) {   // each add-on's server part starts before the page is put together:
            if (a.server() == null) continue;                                             // one that fails is left out, never the whole app (review 2026-12-09 #18)
            try {
                a.server().start(this);
            } catch (RuntimeException | LinkageError e) {
                addOns.drop(a.id(), "its server part failed to start: " + e.getClass().getSimpleName());
            }
        }
        for (String n : addOns.notes) System.out.println("add-ons: " + n);
        this.pages = new Pages(cfg.staticDir, addOns);
        this.site = new Site(cfg, pages);
    }

    /** The Mac user's full name (as the Mac shows it), or their short name; SCRIPTORIUM_WRITER instead, when it is set. */
    static String macUser() {
        String fixed = System.getenv("SCRIPTORIUM_WRITER");   // (the checks name the writer Tester, as the Mac app's test mode does)
        if (fixed != null && !fixed.isBlank()) return fixed.strip();
        try {
            Process p = new ProcessBuilder("id", "-F").redirectErrorStream(true).start();
            String full = new String(p.getInputStream().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8).strip();
            if (p.waitFor() == 0 && !full.isEmpty()) return full;
        } catch (IOException | InterruptedException e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
        }
        return System.getProperty("user.name", "");
    }

    /** A folder name in an address, as Python's urllib.parse.quote writes it (letters, digits and _.-~ as they are; the rest %-escaped from UTF-8). */
    static String quote(String s) {
        StringBuilder b = new StringBuilder();
        for (byte x : s.getBytes(java.nio.charset.StandardCharsets.UTF_8)) {
            int c = x & 0xff;
            if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '.' || c == '-' || c == '~' || c == '/') b.append((char) c);
            else b.append('%').append(String.format("%02X", c));
        }
        return b.toString();
    }

    /** What the story page needs to talk to this server. */
    Map<String, Object> serverCfg(String folder) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("story", folder);
        c.put("img", "/img/" + quote(folder) + "/");
        c.put("writer", writer);
        return c;
    }

    /** The story folder a request names (URL-encoded), when it is a story; null otherwise. */
    String story(String encoded) {
        String f = Http.decode(encoded);   // (Http.decode keeps a "+" as it is)
        return lib.isStory(f) ? f : null;
    }

    void handle(Http h, String token) {
        try {
            route(h, token);
        } catch (OutOfMemoryError e) {   // review 2026-12-09 #6: a story too large for the memory this server may use gets an answer, never a request left hanging
            answerOrClose(h, 507, "This story is too large for the memory Scriptorium may use on this Mac. Nothing was changed.");
        } catch (Exception | StackOverflowError e) {
            answerOrClose(h, 500, "Something went wrong on this Mac: " + e.getClass().getSimpleName());
        }
    }

    private static void answerOrClose(Http h, int code, String msg) {
        try {
            try (java.io.InputStream in = h.ex.getRequestBody()) {   // what is left of the request is read and dropped first (kept nowhere): answering while the browser is still sending would reach it as a broken connection
                byte[] sink = new byte[8192];
                while (in.read(sink) >= 0) { /* dropped */ }
            } catch (IOException ignored) {
                // (already read)
            }
            h.json(code, Map.of("error", msg));
        } catch (Throwable ignored) {   // (the answer was already under way, or there is no memory left even for it: the request is closed)
            h.ex.close();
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
        if (site.serve(h)) return;   // the website's pages: nothing private in them
        if (!h.authed(token)) {
            h.html(401, "<p style='font:16px system-ui;margin:40px'>Open the link that was printed in the terminal when Scriptorium started (it carries a secret, so only you can use it). <a href='/homepage'>What is Scriptorium?</a></p>");
            return;
        }
        if (h.path.equals("/")) {
            Map<String, Object> lib = new LinkedHashMap<>();
            lib.put("name", pages.product);
            lib.put("root", cfg.library.toString());
            lib.put("theme", "");
            lib.put("stories", this.lib.list());
            h.html(200, pages.homeWith(lib));
            return;
        }
        if (h.path.startsWith("/story/")) {
            String folder = story(h.path.substring("/story/".length()));
            if (folder == null) {
                h.text(404, "No such story.");
                return;
            }
            Path p = this.lib.path(folder);
            if (Long.valueOf(4).equals(this.lib.layoutOf(p))) {
                h.html(200, pages.storyWith(store.piecesForPage(p, true), serverCfg(folder)));
                return;
            }
            Map<String, Object> data = this.lib.readWhole(p);   // an older layout: the whole story (the page checks it, upgrades it, and splits it into pieces at its first save)
            Object v = data == null ? null : data.get("version");
            if (data == null || !(Long.valueOf(3).equals(v) || Long.valueOf(4).equals(v))) {
                h.text(500, "This story could not be opened: " + (data == null ? "its data.json is not a story file" : "this story file is from an older version"));
                return;
            }
            h.html(200, pages.storyWith(data, serverCfg(folder)));
            return;
        }
        for (AddOns.AddOn a : addOns.installed.values()) if (a.server() != null && a.server().route(h, null)) return;   // an add-on's own addresses
        h.html(404, site.notFound);
    }

    private void post(Http h, String token) throws IOException {
        if (!"1".equals(h.header("X-TL")) || !h.authed(token)) {
            h.json(403, Map.of("error", "Not allowed."));
            return;
        }
        byte[] raw = h.body(30_000_000);
        if (raw == null) {
            h.json(413, Map.of("error", "Too large."));
            return;
        }
        String body = new String(raw, java.nio.charset.StandardCharsets.UTF_8);
        if (h.path.equals("/api/library")) {
            library(h, Json.object(body));
            return;
        }
        if (h.path.startsWith("/api/save/")) {   // the older one-request save
            String folder = story(h.path.substring("/api/save/".length()));
            if (folder == null) {
                h.json(404, Map.of("error", "No such story."));
                return;
            }
            Object[] r = store.save(folder, body);
            h.json((Integer) r[0], r[1]);
            return;
        }
        if (h.path.startsWith("/api/viewable/")) {   // a viewable application copy of what the page holds now (nothing is written to the folder)
            String folder = story(h.path.substring("/api/viewable/".length()));
            Map<String, Object> o = folder == null ? null : Json.object(body);
            if (o == null || Json.list(o.get("moments")) == null) {
                h.json(400, Map.of("error", "That could not be made into a viewable copy."));
                return;
            }
            h.html(200, pages.storyWith(o, null));
            return;
        }
        if (h.path.startsWith("/api/call/")) {   // one small request while the page saves, file by file
            String folder = story(h.path.substring("/api/call/".length()));
            Map<String, Object> m = Json.object(body);
            if (folder == null || m == null) {
                h.json(400, Map.of("ok", false, "error", "Bad request."));
                return;
            }
            h.json(200, store.call(folder, m));
            return;
        }
        if (h.path.startsWith("/api/versions/") || h.path.startsWith("/api/version/")) {   // earlier versions of a story's pieces, for the History window
            boolean one = h.path.startsWith("/api/version/");
            String folder = story(h.path.substring((one ? "/api/version/" : "/api/versions/").length()));
            Map<String, Object> m = Json.object(body);
            if (m == null) m = Map.of();
            if (folder == null) {
                h.json(404, Map.of("error", "No such story."));
                return;
            }
            Map<String, Object> r = new LinkedHashMap<>();
            if (one) r.put("text", store.version(folder, m.get("path"), m.get("name")));
            else r.put("versions", store.versionList(folder, m.get("paths")));
            h.json(200, r);
            return;
        }
        for (AddOns.AddOn a : addOns.installed.values()) if (a.server() != null && a.server().route(h, body)) return;   // an add-on's own requests
        h.json(404, Map.of("error", "Not found."));
    }

    /** The stories screen's requests: new (with or without the example's names), rename, duplicate, delete (to the Trash). */
    private void library(Http h, Map<String, Object> m) throws IOException {
        if (m == null) {
            h.json(400, Map.of("error", "Bad request."));
            return;
        }
        Object kind = m.get("type");
        String folder = m.get("folder") == null ? "" : String.valueOf(m.get("folder"));
        try {
            if ("new".equals(kind)) {
                h.json(200, Map.of("open", lib.create(Json.str(m.get("title")), Json.truthy(m.get("demo")), demo)));
                return;
            }
            if (!lib.isStory(folder)) {
                h.json(404, Map.of("error", "No such story."));
                return;
            }
            if (!List.of("rename", "duplicate", "delete").contains(kind)) {
                h.json(404, Map.of("error", "Not found."));
                return;
            }
            Path story = lib.path(folder);
            List<String> links = lib.links(story);   // review 2026-12-09 #4: nothing is written through a shortcut in a story's folder (as a save refuses)
            if (!links.isEmpty() && !"delete".equals(kind)) {
                h.json(200, Map.of("error", String.format(Library.LINK_REFUSED, links.get(0))));
                return;
            }
            Object[] turn = store.takeLock(story, "the stories screen");   // review 2026-12-09 #5: renaming, copying and deleting take the story's turn, as a save does
            if (turn[0] == null) {
                Map<String, Object> busy = Json.map(turn[1]);
                String by = busy == null || !Json.truthy(busy.get("by")) ? "Someone" : String.valueOf(busy.get("by"));
                h.json(200, Map.of("error", by + " is saving this story right now. Try again in a moment."));
                return;
            }
            boolean moved = false;
            try {
                if ("rename".equals(kind)) h.json(200, Map.of("ok", lib.rename(folder, Json.str(m.get("title")))));
                else if ("duplicate".equals(kind)) h.json(200, Map.of("ok", lib.duplicate(folder) != null));
                else {
                    Files.deleteIfExists(story.resolve(rules.lockFile));   // (its turn goes with it: the story leaves the folder whole, without a stray lock)
                    moved = lib.trash(folder);
                    if (moved) h.json(200, Map.of("ok", true));
                    else h.json(500, Map.of("error", "The story could not be moved to the Trash."));
                }
            } finally {
                if (!moved) store.dropLock(story, turn[0]);
            }
        } catch (IOException e) {
            h.json(500, Map.of("error", String.valueOf(e.getMessage())));
        }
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
