package scriptorium.http;

import scriptorium.util.Fingerprints;
import scriptorium.util.Json;
import scriptorium.util.Log;
import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * One request and its answer. Who may talk to this server: this computer only (the Host header must name it, and a page
 * from anywhere else is refused by its Origin), and only a browser holding the secret from the link printed at start
 * (kept in a cookie). Every answer says not to keep it and not to guess its type.
 */
public final class Http {
    public static final String SITE_HOST = "scriptorium.localhost";
    public final HttpExchange ex;
    public final String method, path;
    public final Map<String, String> query = new LinkedHashMap<>();

    public Http(HttpExchange ex) {
        this.ex = ex;
        this.method = ex.getRequestMethod();
        URI u = ex.getRequestURI();
        this.path = u.getRawPath() == null ? "/" : u.getRawPath();
        String q = u.getRawQuery();
        if (q != null) {
            for (String part : q.split("&")) {
                int eq = part.indexOf('=');
                String k = decode(eq < 0 ? part : part.substring(0, eq)), v = eq < 0 ? "" : decode(part.substring(eq + 1));
                query.putIfAbsent(k, v);
            }
        }
    }

    public static String decode(String s) {
        try {
            return URLDecoder.decode(s.replace("+", "%2B"), StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return s;
        }
    }

    public String header(String name) { return ex.getRequestHeaders().getFirst(name); }

    /** The Host header names this computer (127.0.0.1, localhost or scriptorium.localhost), and a page that sent an Origin is this server's own. */
    public boolean hostOk() {
        String host = header("Host");
        if (host == null) return false;
        String name = host.contains(":") ? host.substring(0, host.lastIndexOf(':')) : host;
        String origin = header("Origin");
        if (origin != null && !origin.equals("http://" + host)) return false;
        return name.equals("127.0.0.1") || name.equals("localhost") || name.equals(SITE_HOST);
    }

    /** The secret's cookie is named after this server's port, so a second server on another port never replaces the first one's (review 2026-12-09 mac/web #16). */
    public String cookieName() { return "tl" + ex.getLocalAddress().getPort(); }

    /** The browser holds the secret (the tl&lt;port&gt; cookie). */
    public boolean authed(String token) {
        String c = header("Cookie");
        if (c == null) return false;
        for (String part : c.split(";")) {
            String p = part.strip();
            int eq = p.indexOf('=');
            if (eq > 0 && p.substring(0, eq).equals(cookieName())
                    && MessageDigest.isEqual(p.substring(eq + 1).getBytes(StandardCharsets.UTF_8), token.getBytes(StandardCharsets.UTF_8))) return true;
        }
        return false;
    }

    /**
     * The request's body, or null when it is larger than max bytes. A larger one is still read to its end (and thrown away), so the
     * browser gets the answer that says so instead of a broken connection.
     */
    public byte[] body(long max) throws IOException {
        String n = header("Content-Length");
        long len;
        try {
            len = n == null ? 0 : Long.parseLong(n.strip());
        } catch (NumberFormatException e) {
            len = 0;
        }
        if (len > max) {
            throwAway(Math.min(len, 10 * max));   // (one that claims to be larger still is cut off)
            return null;
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (InputStream in = ex.getRequestBody()) {
            byte[] buf = new byte[65536];
            long left = len;
            int r;
            while (left > 0 && (r = in.read(buf, 0, (int) Math.min(buf.length, left))) > 0) {
                out.write(buf, 0, r);
                left -= r;
            }
        }
        return out.toByteArray();
    }

    private void throwAway(long left) throws IOException {
        InputStream in = ex.getRequestBody();
        byte[] buf = new byte[65536];
        int r;
        while (left > 0 && (r = in.read(buf, 0, (int) Math.min(buf.length, left))) > 0) left -= r;
    }

    public void send(int code, byte[] body, String type, Map<String, String> extra) throws IOException {
        Headers h = ex.getResponseHeaders();
        h.set("Content-Type", type);
        h.set("Cache-Control", "no-store");
        h.set("X-Content-Type-Options", "nosniff");
        h.set("Referrer-Policy", "no-referrer");
        h.set("X-Frame-Options", "DENY");   // (never inside another page's frame: review 2026-12-09 mac/web #28)
        if (extra != null) extra.forEach(h::set);
        boolean head = method.equals("HEAD");
        try {
            ex.sendResponseHeaders(code, head || body.length == 0 ? -1 : body.length);
            if (!head && body.length > 0) {
                try (OutputStream o = ex.getResponseBody()) {
                    o.write(body);
                }
            }
        } catch (IOException e) {   // the page was closed or left before its answer arrived: nothing went wrong here (body is in memory: only the way to the browser can fail)
            Log.debug("The browser left before the answer to " + method + " " + path);
        }
        ex.close();
    }

    /**
     * Sends a file the browser may keep, tagged by its content (ETag, after Pixel Studios). When the browser already has this
     * version (If-None-Match) the answer is 304 with no body. cache is the Cache-Control: "no-cache" (keep it, but ask each time)
     * wherever an old copy would do harm. Never for an answer made fresh for each request (the secret, a story, unsaved edits):
     * those keep send()'s "no-store". tag: the whole file's tag (a part of a clip carries its file's), or null to make it from body.
     */
    public void sendTagged(int code, byte[] body, String tag, String type, String cache, Map<String, String> extra) throws IOException {
        String t = tag != null ? tag : tagOf(body);
        Map<String, String> head = new LinkedHashMap<>();
        if (extra != null) head.putAll(extra);
        head.put("ETag", t);
        head.put("Cache-Control", cache);
        if (code == 200 && (method.equals("GET") || method.equals("HEAD")) && tagMatches(header("If-None-Match"), t)) {
            drain();   // (nothing should be sent with a GET, but what is is read first)
            send(304, new byte[0], type, head);
            return;
        }
        send(code, body, type, head);
    }

    /** A file's tag: the fingerprint of its exact bytes, in quotes as HTTP wants it. */
    public static String tagOf(byte[] body) { return "\"" + Fingerprints.of(body) + "\""; }

    /** Does the browser's If-None-Match name this tag? (a list, a weak W/ tag, or *) */
    public static boolean tagMatches(String ifNoneMatch, String tag) {
        if (ifNoneMatch == null || ifNoneMatch.isBlank()) return false;
        for (String one : ifNoneMatch.split(",")) {
            String t = one.strip();
            if (t.startsWith("W/")) t = t.substring(2);
            if (t.equals("*") || t.equals(tag)) return true;
        }
        return false;
    }

    private void drain() {
        try (InputStream in = ex.getRequestBody()) {
            byte[] sink = new byte[8192];
            while (in.read(sink) >= 0) { /* dropped */ }
        } catch (IOException ignored) {
            // (nothing to read)
        }
    }

    /**
     * Sends a file a little at a time (a backup of a whole library is never held in memory), with the usual headers. length:
     * its size in bytes.
     */
    public void sendStream(int code, InputStream body, long length, String type, Map<String, String> extra) throws IOException {
        Headers h = ex.getResponseHeaders();
        h.set("Content-Type", type);
        h.set("Cache-Control", "no-store");
        h.set("X-Content-Type-Options", "nosniff");
        h.set("Referrer-Policy", "no-referrer");
        h.set("X-Frame-Options", "DENY");
        if (extra != null) extra.forEach(h::set);
        boolean head = method.equals("HEAD");
        ex.sendResponseHeaders(code, head || length == 0 ? -1 : length);
        try (InputStream in = body) {
            if (!head && length > 0) {
                try (OutputStream o = ex.getResponseBody()) {
                    in.transferTo(o);
                }
            }
        }
        ex.close();
    }

    /** The size the request says its body has (Content-Length), or -1 when it doesn't say. */
    public long bodyLength() {
        String n = header("Content-Length");
        try {
            return n == null ? -1 : Long.parseLong(n.strip());
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    public void html(int code, String body) throws IOException { send(code, body.getBytes(StandardCharsets.UTF_8), "text/html; charset=utf-8", null); }

    public void text(int code, String body) throws IOException { send(code, body.getBytes(StandardCharsets.UTF_8), "text/plain", null); }

    public void json(int code, Object o) throws IOException { send(code, Json.write(o).getBytes(StandardCharsets.UTF_8), "application/json; charset=utf-8", null); }
}
