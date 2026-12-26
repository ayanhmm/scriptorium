package scriptorium.web;

import scriptorium.util.Json;
import testsupport.Answer;
import testsupport.Checks;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;

import static scriptorium.web.EdgesTest.call;
import static scriptorium.web.EdgesTest.names;
import static scriptorium.web.EdgesTest.no;
import static scriptorium.web.EdgesTest.str;
import static scriptorium.web.EdgesTest.yes;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;

/** Test group: edges, its second half: "&lt;" in a story's page, text that is not UTF-8, sizes in bytes, a backup that fails part way, the lock. */
final class EdgesTest2 {
    private EdgesTest2() {}

    static void pages(Checks c, TestServer s, Path lib) throws Exception {
        Path tale = lib.resolve("tale");
        // "<" in the story: the data block in the page can never end early
        writeJson(lib.resolve("old-layout").resolve("data.json"), story(null, d -> Py.asMap(d.get("meta")).put("title", "A <!--<script> title</script>")));
        String page = s.get("/story/old-layout/chart").text();
        String block = after(page, "<script id=\"data\" type=\"application/json\">");
        block = block.substring(0, Math.max(0, block.indexOf("</script>")));
        Object meta = Py.get(Json.parse(block), "meta", null);
        c.check("the story's data in its page escapes every \"<\" (the data block can never end early)", !block.contains("<") && "A <!--<script> title</script>".equals(Py.get(meta, "title", null)), block.length() > 300 ? block.substring(0, 300) : block);
        String boot = after(s.get("/").text(), "<script>window.__LIB=");
        boot = boot.substring(0, Math.max(0, boot.indexOf("</script>")));
        c.check("the stories screen's data escapes every \"<\" in it", !boot.contains("<!--") && boot.contains("\\u003c!--"));
        // History: a kept version that is not UTF-8 text answers nothing
        Path bad = tale.resolve("versions").resolve("bodies").resolve("char--Bad");
        Files.createDirectories(bad);
        Files.write(bad.resolve("20260101-000000.json"), new byte[] {'{', (byte) 0xff, (byte) 0xfe, '}'});
        Answer a = s.get("/api/stories/tale/history/bodies/char--Bad.json/20260101-000000.json");
        c.check("a kept version that is not UTF-8 text is said not to be there, never a failure", a.status() == 404 && a.json() instanceof Map<?, ?> m && !m.containsKey("text"), a.status() + " " + a.text());
        Path badFile = tale.resolve("bodies").resolve("char--Bad.json");
        Files.write(badFile, new byte[] {'{', (byte) 0xff});
        Map<String, Object> r = call(s, Py.map("op", "read", "path", "bodies/char--Bad.json"));
        c.check("a file that is not UTF-8 text is said to be unreadable, never taken for \"no such file\"", no(r.get("ok")) && str(r.get("error")).contains("not readable text"), r);
        Files.delete(badFile);
        // sizes are counted in bytes: 4,000,001 Devanagari letters (12 MB of UTF-8) is too large for one file
        // (the request is the text json.dumps makes, the 4,000,001 letters put in afterwards: PyJson escapes each one slowly)
        String big = PyJson.dumps(Py.map("key", "char:Big", "text", Py.map("premise", "@@")), false);
        String body = PyJson.dumps(Py.map("op", "write", "path", "bodies/char--Big.json", "text", big)).replace("@@", "\\u0915".repeat(4_000_001));
        Map<String, Object> w = s.post("/api/test/call/tale", body).obj();
        c.check("a file over 12 MB in UTF-8 (though fewer characters) is refused, as the Mac app counts it", no(w.get("ok")) && !Files.exists(tale.resolve("bodies").resolve("char--Big.json")), w);
    }

    static void backupAndLock(Checks c, TestServer s, Path lib) throws IOException {
        Path tale = lib.resolve("tale");
        // a folder backup that fails part way is taken away
        Path snaps = tale.resolve("snaps");
        Files.createDirectories(snaps);
        Files.writeString(snaps.resolve("x.json"), "{}");
        Set<String> before = names(tale.resolve("backups"));
        boolean made;   // (root ignores permissions, as Windows has none of these: the failure can't be made, and the check below would only say so)
        Map<String, Object> b;
        try {
            made = unreadable(snaps);
            Map<String, Object> cur = call(s, Py.map("op", "read", "path", "data.json"));
            b = call(s, Py.map("op", "begin", "paths", List.of("data.json"), "bases", Py.map("data.json", cur.get("stamp")), "backup", true, "writer", "A"));
            call(s, Py.map("op", "end", "lock", b.get("lock")));
        } finally {   // (readable again whatever happens, or nothing could remove the scratch folder: review 2026-12-09 #31)
            readable(snaps);
        }
        Set<String> after = names(tale.resolve("backups"));
        if (made) c.check("a folder backup that fails part way is taken away, never left half made (and the save still begins)", yes(b.get("ok")) && no(b.get("backedUp")) && after.equals(before), b + " " + before + " " + after);
        // the lock: a second save waits its turn; a lapsed one is taken over
        Map<String, Object> b1 = call(s, Py.map("op", "begin", "paths", List.of(), "bases", Map.of(), "writer", "Priya"));
        Map<String, Object> b2 = call(s, Py.map("op", "begin", "paths", List.of(), "bases", Map.of(), "writer", "Me"));
        Object busy = Py.get(b2, "busy", Map.of());
        c.check("while one save holds the story's turn, another is told who is saving and until when", yes(b1.get("ok")) && no(b2.get("ok")) && "Priya".equals(Py.get(busy, "by", null)) && Py.get(busy, "until", null) instanceof Number n && n.doubleValue() > System.currentTimeMillis(), b1 + " " + b2);
        Path saving = tale.resolve(".saving");
        Map<String, Object> lk = Py.asMap(loadJson(saving, Py.map()));
        lk.put("until", System.currentTimeMillis() - 1.0);
        writeJson(saving, lk);
        Map<String, Object> b3 = call(s, Py.map("op", "begin", "paths", List.of(), "bases", Map.of(), "writer", "Me"));
        Map<String, Object> lost = call(s, Py.map("op", "write", "path", "data.json", "text", "{}", "lock", b1.get("lock")));
        c.check("a turn that lapsed is taken over, and the old save learns it lost its turn", yes(b3.get("ok")) && yes(lost.get("lockLost")), b3 + " " + lost);
        call(s, Py.map("op", "end", "lock", b3.get("lock")));
        Files.writeString(saving, "{not json");
        Map<String, Object> b4 = call(s, Py.map("op", "begin", "paths", List.of(), "bases", Map.of()));
        c.check("a lock file being written (unreadable, and new) counts as someone's turn", "".equals(Py.get(Py.get(b4, "busy", Map.of()), "by", null)), b4);
        Files.delete(saving);
    }

    /** What follows the first `mark` ("" when it isn't there). */
    private static String after(String s, String mark) {
        int at = s.indexOf(mark);
        return at < 0 ? "" : s.substring(at + mark.length());
    }

    /** Makes a folder unreadable; false where that can't be done (root ignores permissions, and Windows has none of these). */
    private static boolean unreadable(Path dir) throws IOException {
        try {
            Files.setPosixFilePermissions(dir, Set.of());
        } catch (UnsupportedOperationException none) {
            return false;
        }
        try (Stream<Path> l = Files.list(dir)) {
            return l.count() < 0;   // (listed all the same: permissions don't count for this user)
        } catch (IOException refused) {
            return true;
        }
    }

    private static void readable(Path dir) throws IOException {
        try {
            Files.setPosixFilePermissions(dir, PosixFilePermissions.fromString("rwxr-xr-x"));
        } catch (UnsupportedOperationException none) {
            // (Windows)
        }
    }
}
