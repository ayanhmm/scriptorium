package scriptorium.web;

import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.Arrays;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: etag. Files the server sends carry an ETag made from their content, and a browser that already has that version
 * gets 304 with no body (If-None-Match). Website pages, /config.js, /site.js, pictures, clips and icons are no-cache (asked each
 * time, so an update shows on the next load); part requests still work. Pages made fresh for each request (the stories screen,
 * a story, Site Settings) and every answer under /api/ stay no-store, with no tag.
 */
public final class EtagTest {
    private EtagTest() {}

    private static final String PNG = Base64.getEncoder().encodeToString(HexFormat.of().parseHex("89504e470d0a1a0a0000000d4948445200000001000000010806000000" + "1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082"));

    /** A GET with these headers, with or without the secret. */
    private static Answer get(TestServer s, String path, Map<String, String> headers, boolean cookie) throws IOException { return s.req("GET", path, null, headers, cookie, null); }

    private static Answer again(TestServer s, String path, String tag, boolean cookie) throws IOException { return get(s, path, Map.of("If-None-Match", tag), cookie); }

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        try {
            writeLayout4(lib.resolve("tale"), story());
            try (TestServer s = TestServer.start(lib)) {
                website(c, s);
                fresh(c, s, lib);
            }
        } finally {
            AppFolder.delete(lib);
        }
    }

    private static void website(Checks c, TestServer s) throws IOException {
        for (String path : List.of("/homepage", "/privacy", "/config.js", "/site.js", "/favicon.png", "/img/chart.webp")) {
            String cache = "no-cache";
            Answer a = get(s, path, Map.of(), false);
            String tag = a.header("etag");
            Answer b = again(s, path, tag, false);
            c.check(path + " carries a tag from its content and says " + cache, a.status() == 200 && tag.startsWith("\"") && tag.length() == 18 && cache.equals(a.headers().get("cache-control")), a.status() + " " + a.headers());
            c.check(path + " a second time, with its tag, is 304 with no body", b.status() == 304 && b.body().length == 0 && tag.equals(b.headers().get("etag")), b.status() + " " + b.headers());
            c.check(path + " with an old tag is sent whole again", again(s, path, "\"0000000000000000\"", false).status() == 200);
        }
        Answer a = get(s, "/homepage", Map.of("If-None-Match", "W/\"x\", " + get(s, "/homepage", Map.of(), false).header("etag")), false);
        c.check("a list of tags and weak tags are understood", a.status() == 304, a.status());
        List<String> vids;
        try (Stream<Path> l = Files.list(Kit.HOME.resolve("static").resolve("video"))) {
            vids = l.map(p -> p.getFileName().toString()).sorted().toList();
        }
        if (!vids.isEmpty()) {
            String clip = "/video/" + vids.get(0);
            Answer whole = get(s, clip, Map.of(), false);
            Answer part = get(s, clip, Map.of("Range", "bytes=0-99"), false);
            c.check("a part of a clip is still sent (206) and carries the whole clip's tag", part.status() == 206 && part.body().length == 100 && part.header("etag").equals(whole.header("etag")) && Arrays.equals(part.body(), Arrays.copyOf(whole.body(), Math.min(100, whole.body().length))), part.status() + " " + part.headers());
            Answer old = get(s, clip, Map.of("Range", "bytes=0-99", "If-Range", "\"0000000000000000\""), false);
            Answer now = get(s, clip, Map.of("Range", "bytes=0-99", "If-Range", whole.header("etag")), false);
            c.check("a part is only sent of the clip the browser already has (If-Range): of an older one it gets the whole new clip", old.status() == 200 && Arrays.equals(old.body(), whole.body()) && now.status() == 206, old.status() + " " + now.status());
        }
    }

    private static void fresh(Checks c, TestServer s, Path lib) throws IOException {
        for (String path : List.of("/", "/story/tale/chart", "/settings", "/api/stories")) {
            Answer a = s.get(path);
            c.check(path + " is made fresh for each request: no-store and no tag", a.status() == 200 && "no-store".equals(a.headers().get("cache-control")) && !a.headers().containsKey("etag"), a.status() + " " + a.headers());
        }
        Object got = s.post("/api/image/tale", Py.map("ext", "png", "data", PNG)).json();
        String name = got instanceof Map<?, ?> m && m.containsKey("name") ? String.valueOf(m.get("name")) : "x";
        Answer a = s.get("/img/tale/" + name);
        String tag = a.header("etag");
        c.check("a story's picture carries a tag, private, asked each time", a.status() == 200 && !tag.isEmpty() && "private, no-cache".equals(a.headers().get("cache-control")) && again(s, "/img/tale/" + name, tag, true).status() == 304, a.status() + " " + a.headers());
        Files.write(lib.resolve("tale").resolve("images").resolve(name), "changed".getBytes(java.nio.charset.StandardCharsets.UTF_8), StandardOpenOption.APPEND);
        Answer b = again(s, "/img/tale/" + name, tag, true);
        String newTag = b.headers().get("etag");
        c.check("a changed file is sent again, with a new tag", b.status() == 200 && new String(b.body(), java.nio.charset.StandardCharsets.ISO_8859_1).endsWith("changed") && newTag != null && !newTag.isEmpty() && !newTag.equals(tag), b.status() + " " + b.headers());
        int st = again(s, "/img/tale/" + name, tag, false).status();
        c.check("a picture needs the secret, tag or not", st == 401 || st == 404, st);
    }
}
