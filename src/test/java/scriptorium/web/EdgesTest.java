package scriptorium.web;

import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Stream;

import static testsupport.StoryFixtures.detailFile;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: edges. The local server's edge cases, seen from outside: shortcuts in a shared story folder, "&lt;" in a story,
 * sizes in bytes, damaged versions, a backup that fails part way, the lock. (It needs shortcuts and file permissions: not run on Windows.)
 */
public final class EdgesTest {
    private EdgesTest() {}

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        Path secret = AppFolder.scratch();
        try {
            writeLayout4(lib.resolve("tale"), story());
            Files.writeString(secret.resolve("private.txt"), "PRIVATE");
            try (TestServer s = TestServer.start(lib)) {
                shortcuts(c, s, lib, secret);
                EdgesTest2.pages(c, s, lib);
                EdgesTest2.backupAndLock(c, s, lib);
            }
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(secret);
        }
    }

    /** One step of a save (/api/test/call/tale), answered as JSON. */
    static Map<String, Object> call(TestServer s, Map<String, Object> m) throws IOException { return s.post("/api/test/call/tale", m).obj(); }

    /** Python's `x is False` / `x is True`. */
    static boolean no(Object v) { return Boolean.FALSE.equals(v); }

    static boolean yes(Object v) { return Boolean.TRUE.equals(v); }

    static String str(Object v) { return v == null ? "" : String.valueOf(v); }

    private static void shortcuts(Checks c, TestServer s, Path lib, Path secret) throws Exception {
        Path tale = lib.resolve("tale");
        String mira = "bodies/" + detailFile("char:Mira");
        // a shortcut among the story's files: no save, no copy, no presence through it
        Path zed = tale.resolve("bodies").resolve("char--Zed.json");
        Files.createSymbolicLink(zed, secret.resolve("private.txt"));
        Map<String, Object> b = call(s, Py.map("op", "begin", "paths", List.of(), "bases", Map.of(), "backup", true, "writer", "A"));
        boolean copied = false;
        if (Files.isDirectory(tale.resolve("backups"))) {
            try (Stream<Path> all = Files.walk(tale.resolve("backups"))) {
                for (Path f : all.filter(p -> Files.isRegularFile(p) && !Files.isSymbolicLink(p)).toList()) {
                    if (new String(Files.readAllBytes(f), StandardCharsets.UTF_8).contains("PRIVATE")) copied = true;
                }
            }
        }
        c.check("a save refuses while the story's folder holds a shortcut, and says where it is", no(b.get("ok")) && str(b.get("error")).contains("bodies/char--Zed.json") && !copied && !Files.exists(tale.resolve(".saving")), b);
        Files.delete(zed);
        // a story folder that is itself a shortcut is not read through (the stamp and the text of a file outside the story)
        Path outsideDir = secret.resolve("outside-entries");
        Files.createDirectories(outsideDir);
        Files.writeString(outsideDir.resolve("x.json"), "{\"PRIVATE\": 1}");
        Path entries = tale.resolve("entries"), aside = tale.resolve("entries-aside");
        if (Files.isDirectory(entries)) Files.move(entries, aside);
        Files.createSymbolicLink(entries, outsideDir);
        Map<String, Object> r = call(s, Py.map("op", "read", "path", "entries/x.json"));
        c.check("a file behind a shortcut folder is not read, though the story's own files still are", no(r.get("ok")) && !PyJson.dumps(r).contains("PRIVATE") && yes(call(s, Py.map("op", "read", "path", "data.json")).get("ok")), r);
        Files.delete(entries);
        if (Files.isDirectory(aside)) Files.move(aside, entries);
        Path victim = secret.resolve("victim.txt");
        Files.writeString(victim, "KEEP");
        Path tmp = tale.resolve("bodies").resolve("char--Mira.json.tmp");
        Files.createSymbolicLink(tmp, victim);
        Map<String, Object> cur = call(s, Py.map("op", "read", "path", mira));
        b = call(s, Py.map("op", "begin", "paths", List.of(mira), "bases", Py.map(mira, cur.get("stamp")), "writer", "A"));
        c.check("a shortcut left in place of a temporary file also stops a save from beginning", no(b.get("ok")) && str(b.get("error")).contains("char--Mira.json.tmp"), b);
        Map<String, Object> o = Py.asMap(Json.parse(str(cur.get("text"))));
        Py.asMap(o.get("text")).put("premise", List.of(Py.map("id", "p1", "t", "Written past a shortcut")));
        // (a write itself checks no shortcuts, begin does: its temporary file must never follow one. The one-request save is gone: review 2026-12-09 mac/web #27)
        Map<String, Object> w = call(s, Py.map("op", "write", "path", mira, "text", PyJson.dumps(o), "base", cur.get("stamp")));
        c.check("a temporary file is never written through a shortcut left in its place", yes(w.get("ok")) && Files.readString(victim).equals("KEEP") && !Files.isSymbolicLink(tmp) && Files.readString(tale.resolve(mira)).contains("Written past a shortcut"), w);
        Path otherApp = secret.resolve("other-app");
        Files.createDirectories(otherApp);
        Path old = otherApp.resolve("settings.json");
        Files.writeString(old, "{}");
        Files.setLastModifiedTime(old, FileTime.fromMillis(1000));
        Path presence = tale.resolve(".presence");
        Files.createSymbolicLink(presence, otherApp);
        r = call(s, Py.map("op", "presence", "me", Py.map("id", "window0001", "name", "A")));
        Set<String> left = names(otherApp);
        c.check("presence never writes or clears through a shortcut in place of its folder", yes(r.get("ok")) && List.of().equals(r.get("people")) && Files.exists(old) && left.equals(Set.of("settings.json")), r + " " + left);
        Files.delete(presence);
    }

    /** The names in a folder (sorted), or none when it isn't there. */
    static Set<String> names(Path dir) throws IOException {
        Set<String> out = new TreeSet<>();
        if (!Files.isDirectory(dir)) return out;
        try (Stream<Path> l = Files.list(dir)) {
            l.forEach(p -> out.add(p.getFileName().toString()));
        }
        return out;
    }
}
