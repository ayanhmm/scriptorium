package scriptorium.story;

import scriptorium.util.Json;
import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Kit;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.RawHttp;
import testsupport.StoryFixtures;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.list;
import static testsupport.Py.map;
import static testsupport.Py.truthy;

/**
 * The server the "server" group talks to, as a browser would: a scratch library holding the test story, a home folder with
 * a Trash, and the requests the scenario makes (no X-TL header unless given, so the checks of the header can leave it out).
 */
final class ServerScenario implements AutoCloseable {
    static final Map<String, String> TL = Map.of("X-TL", "1");
    final Path tmp, lib, home, sr, cardp;
    final TestServer s;
    final int port;
    final String token, line;
    /** The story the saves send ("Edited In The Browser"), and the turn the later parts hold. */
    Map<String, Object> d;
    Object lock;

    ServerScenario() throws IOException {
        tmp = AppFolder.scratch();
        lib = tmp.resolve("lib");
        home = tmp.resolve("home");
        sr = lib.resolve("the-salt-road");
        cardp = sr.resolve("card.json");
        StoryFixtures.writeJson(sr.resolve("data.json"), StoryFixtures.story());
        Files.createDirectories(home.resolve(".Trash"));
        s = TestServer.start(lib, Map.of("TIMELINE_DATA_DIR", lib.toString(), "HOME", home.toString()));
        port = s.port;
        token = s.token;
        line = s.link;
    }

    @Override
    public void close() {
        s.close();
        try {
            AppFolder.delete(tmp);
        } catch (IOException left) {
            // (a scratch folder that can't go now is cleared by a later run)
        }
    }

    // ----- requests

    /** Any request; a request the server dropped unanswered is status 0 (a failed check, never a stopped run). */
    Answer req(String method, String path, Object body, Map<String, String> headers, boolean cookie, String host) {
        Map<String, String> h = new LinkedHashMap<>(headers == null ? Map.of() : headers);
        if (cookie) h.put("Cookie", "tl" + port + "=" + token);
        if (host != null) h.put("Host", host);
        byte[] b = body == null ? null : body instanceof String t ? t.getBytes(StandardCharsets.UTF_8) : PyJson.dumps(body).getBytes(StandardCharsets.UTF_8);
        try {
            return RawHttp.send("127.0.0.1", port, method, path, b, h, 10_000);
        } catch (IOException | RuntimeException dropped) {
            return new Answer(0, Map.of(), new byte[0]);
        }
    }

    Answer get(String path) { return req("GET", path, null, null, true, null); }

    Answer getHost(String path, String host) { return req("GET", path, null, null, true, host); }

    Answer getNoCookie(String path) { return req("GET", path, null, null, false, null); }

    /** POST with the page's own header. */
    Answer post(String path, Object body) { return req("POST", path, body, TL, true, null); }

    /** One file-by-file request to the test story. */
    Map<String, Object> call(Map<String, Object> m) { return callAnswer(m).obj(); }

    Answer callAnswer(Map<String, Object> m) { return post("/api/test/call/the-salt-road", m); }

    /** What the stories screen asks (server_kit.shelf): {type, folder, title, demo} sent to its address. */
    Map<String, Object> shelf(Map<String, Object> m) {
        String type = String.valueOf(m.get("type"));
        String how = switch (type) { case "rename" -> "PUT"; case "delete" -> "DELETE"; default -> "POST"; };
        String at = m.containsKey("folder") ? "/" + TestServer.quote(String.valueOf(m.get("folder"))) : "";
        Map<String, Object> rest = new LinkedHashMap<>(m);
        rest.remove("type");
        rest.remove("folder");
        return req(how, "/api/stories" + at + (type.equals("duplicate") ? "/copy" : ""), PyJson.dumps(rest), TL, true, null).obj();
    }

    /** What a save answered: its code and its answer. */
    record Saved(int status, Map<String, Object> answer) {}

    Saved postSave(String folder, String text) { return postSave(folder, text, TL, true); }

    /**
     * A save file by file at /api/test/call (begin, write each file, remove, end), answered the way the checks read it: 200 with
     * each file's stamp, 409 with the files someone else changed (their words and stamp), 400 when refused, 403 without the header or cookie.
     */
    Saved postSave(String folder, String text, Map<String, String> headers, boolean cookie) {
        String path = "/api/test/call/" + TestServer.quotePath(folder);
        java.util.function.Function<Map<String, Object>, Answer> call = m -> req("POST", path, PyJson.dumps(m), headers, cookie, null);
        Map<String, Object> m = Json.object(text);
        Object files0 = m == null ? null : m.get("files");
        Object removed0 = m == null ? null : truthy(m.get("removed")) ? m.get("removed") : new ArrayList<>();
        if (m == null || !m.containsKey("files") || !(files0 instanceof Map) || !(removed0 instanceof List)) {   // (still asked, so a missing header or cookie is answered as such)
            Answer a = call.apply(map("op", "begin", "paths", list(), "bases", map(), "writer", "Tester"));
            if (truthy(a.obj().get("lock"))) call.apply(map("op", "end", "lock", a.obj().get("lock")));
            return new Saved(a.status() != 200 ? a.status() : 400, map("error", "That is not a story file."));
        }
        Map<String, Object> files = asMap(files0);
        List<Object> removed = asList(removed0);
        boolean fresh = truthy(m.get("fresh"));
        List<Object> paths = new ArrayList<>(files.keySet());
        paths.addAll(removed);
        Object bases = truthy(m.get("bases")) ? m.get("bases") : map();
        Answer a = call.apply(map("op", "begin", "paths", paths, "bases", bases, "fresh", fresh, "migrate", truthy(m.get("migrate")), "writer", truthy(m.get("writer")) ? m.get("writer") : "Tester"));
        Map<String, Object> b = a.obj();
        if (a.status() != 200) return new Saved(a.status(), b);
        if (b.get("conflicts") != null && !truthy(b.get("ok"))) {
            Map<String, Object> conf = new LinkedHashMap<>();
            asMap(b.get("conflicts")).forEach((p, st) -> conf.put(p, map("text", call.apply(map("op", "read", "path", p)).obj().get("text"), "stamp", st)));
            return new Saved(409, map("ok", false, "error", "Someone else changed this story.", "conflicts", conf));
        }
        if (!truthy(b.get("ok"))) return new Saved(400, b);
        Object lk = b.get("lock");
        Map<String, Object> stamps = new LinkedHashMap<>();
        List<String> order = new ArrayList<>(files.keySet());
        order.sort((x, y) -> Boolean.compare(x.equals("data.json"), y.equals("data.json")));   // (data.json last, as the page writes it)
        for (String p : order) {
            Map<String, Object> w = call.apply(map("op", "write", "path", p, "text", files.get(p), "lock", lk, "fresh", fresh)).obj();
            if (!truthy(w.get("ok"))) {
                call.apply(map("op", "end", "lock", lk));
                return new Saved(400, w);
            }
            stamps.put(p, w.get("stamp"));
        }
        for (Object p : removed) {
            call.apply(map("op", "remove", "path", p, "lock", lk));
            stamps.put(String.valueOf(p), null);
        }
        Map<String, Object> e = call.apply(map("op", "end", "lock", lk, "card", m.get("card"))).obj();
        return new Saved(200, map("ok", true, "stamps", stamps, "time", e.get("time")));
    }

    // ----- files, and reading what came back

    /** A card written as given: text as it is, anything else as JSON. */
    void putCard(Object v) throws IOException { Files.writeString(cardp, v instanceof String t ? t : PyJson.dumps(v), StandardCharsets.UTF_8); }

    /** A JSON object file, or an empty one when it is missing or not JSON. */
    static Map<String, Object> load(Path p) { return StoryFixtures.loadJson(p); }

    /** A file's text, or "" when it can't be read. */
    static String read(Path p) {
        try {
            return Kit.read(p);
        } catch (IOException e) {
            return "";
        }
    }

    /** The names in a folder, sorted; none when it isn't there. */
    static List<String> names(Path dir) {
        if (!Files.isDirectory(dir)) return List.of();
        try (Stream<Path> s = Files.list(dir)) {
            return s.map(p -> p.getFileName().toString()).sorted().toList();
        } catch (IOException e) {
            return List.of();
        }
    }

    static boolean exists(Path p) { return Files.exists(p); }

    static boolean isDir(Path p) { return Files.isDirectory(p); }

    /** A value inside maps (by key) and lists (by index); null when it isn't there. */
    static Object at(Object v, Object... keys) {
        for (Object k : keys) {
            if (k instanceof Integer i) {
                List<Object> l = asList(v);
                v = i < l.size() ? l.get(i) : null;
            } else {
                v = Py.get(v, String.valueOf(k), null);
            }
        }
        return v;
    }

    /** A value as text, "" for none (Python's (v or "")). */
    static String str(Object v) { return v == null ? "" : String.valueOf(v); }

    /** A JSON number equal to n. */
    static boolean num(Object v, long n) { return v instanceof Number x && x.doubleValue() == n; }

    /** The first 16 hex digits of the SHA-256 of a text. */
    static String fpx(String t) { return Kit.sha256(t.getBytes(StandardCharsets.UTF_8)).substring(0, 16); }

    /** The text as a JSON object (an empty one when it isn't). */
    static Map<String, Object> parse(String t) {
        Map<String, Object> m = Json.object(t);
        return m == null ? new LinkedHashMap<>() : m;
    }
}
