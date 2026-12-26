package scriptorium.wholebackup;

import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.TestServer;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import static scriptorium.wholebackup.BackupKit.byFolder;
import static scriptorium.wholebackup.BackupKit.filesOf;
import static scriptorium.wholebackup.BackupKit.make;
import static scriptorium.wholebackup.BackupKit.names;
import static scriptorium.wholebackup.BackupKit.readBack;
import static scriptorium.wholebackup.BackupKit.send;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout2;
import static testsupport.StoryFixtures.writeLayout3;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: backup. Site Settings > Storage > Back up everything and Read a backup back. A round trip byte for byte (accented
 * and non-Latin story names, older layouts, the settings without the port), what is left out (locks, presence, temporary
 * files, logs, the secret, old versions when asked), keep both / replace / skip and a stop part way at each point
 * (BackupChoices), a story being saved, and every kind of hostile zip refused with nothing changed, a damaged story among
 * good ones (BackupHostileChecks).
 */
public final class BackupTest {
    private BackupTest() {}

    static final List<String> LEFT = List.of(".saving", ".presence/abc123def", "data.json.tmp", "notes.log", "entries/x.json.part", ".restored");
    static final List<String> FOLDERS = List.of("tale", "café-crème", "物語-ひとつ", "older", "third");
    private static final Pattern SAVED = Pattern.compile("\\d{4}-\\d\\d-\\d\\dT.*", Pattern.DOTALL);

    /** Four stories (pieces, an accented name, a non-Latin name, an older layout) with old versions and files a backup leaves out. */
    private static void library(Path lib) throws Exception {
        writeLayout4(lib.resolve("tale"), story("Tale"));
        writeLayout4(lib.resolve("tale/backups/data-20261101-090000"), story("Tale in November"));
        writeJson(lib.resolve("tale/versions/entries/episode--m1/20261101-090000.json"), Py.map("old", true));
        for (String rel : LEFT) {
            Path f = lib.resolve("tale").resolve(rel);
            Files.createDirectories(f.getParent());
            Files.writeString(f, "{}");
            Files.setLastModifiedTime(f, FileTime.fromMillis(946684800_000L));   // (an old lock: nobody holds the turn)
        }
        writeLayout4(lib.resolve("café-crème"), story("Café crème"));
        writeLayout4(lib.resolve("物語-ひとつ"), story("物語"));
        writeLayout2(lib.resolve("older"), story("Older layout"));
        writeLayout3(lib.resolve("third"), story("Third layout"));
        writeJson(lib.resolve(".settings/configs/server.json"), Py.map("port", 7999L, "requestsPerMinute", 5000L));
        writeJson(lib.resolve(".settings/feature-flags.json"), Py.map("maps", false));
    }

    public static void run(Checks c) throws Exception {
        Path home = AppFolder.scratch(), lib = AppFolder.scratch(), lib2 = AppFolder.scratch();
        Files.createDirectories(home.resolve(".Trash"));
        library(lib);
        Map<String, String> env = Map.of("HOME", home.toString());
        Map<String, Map<String, String>> keep = new LinkedHashMap<>();
        BackupKit.Made made;
        try (TestServer s = TestServer.start(lib, env)) {
            s.get("/");   // (the stories' cards are written: they are part of each story as it is backed up)
            for (String f : FOLDERS) keep.put(f, filesOf(lib.resolve(f)));
            keep.get("tale").keySet().removeAll(LEFT);
            made = make(s, true, true);
            making(c, s, lib, made);
        }
        byte[] data = made.data();
        try (TestServer t = TestServer.start(lib2, env)) {
            readingBack(c, t, lib2, data, keep);
        }
        BackupChoices.choices(c, lib, home, data, keep);
        BackupChoices.stops(c, home, data, keep);
        BackupHostileChecks.hostile(c);
        BackupHostileChecks.damagedStory(c);
        for (Path d : List.of(home, lib, lib2)) AppFolder.delete(d);
    }

    private static void making(Checks c, TestServer s, Path lib, BackupKit.Made made) throws Exception {
        Map<String, Object> r = made.answer();
        byte[] data = made.data();
        Map<String, byte[]> z = BackupKit.unzip(data);
        List<String> names = new ArrayList<>(z.keySet());
        c.check("Back up everything makes one zip of every story, and sends it", data != null && Long.valueOf(5).equals(r.get("stories")) && r.get("skipped") instanceof List<?> l && l.isEmpty(), r);
        c.check("accented and non-Latin story names are kept as they are", names.contains("stories/café-crème/data.json") && names.contains("stories/物語-ひとつ/data.json"), names);
        c.check("locks, presence files, temporary files, logs and the restore mark are left out", !names.isEmpty()
                && names.stream().noneMatch(n -> n.contains("/.presence/") || LEFT.stream().anyMatch(x -> n.endsWith("/" + x))), names);
        c.check("the secret is nowhere in it", data != null && !BackupKit.contains(data, s.token.getBytes(StandardCharsets.UTF_8)));
        c.check("the settings are in it, never the port", Map.of("requestsPerMinute", 5000L).equals(json(z.get("settings/configs/server.json"))) && names.contains("settings/feature-flags.json"), names);
        c.check("the old versions are in it unless left out", names.contains("stories/tale/backups/data-20261101-090000/data.json") && names.contains("stories/tale/versions/entries/episode--m1/20261101-090000.json"), names);
        Map<String, Object> titles = new LinkedHashMap<>();
        for (Object x : Py.asList(Py.get(json(z.get("scriptorium-backup.json")), "stories", null))) titles.put(String.valueOf(Py.get(x, "folder", "")), Py.get(x, "title", null));
        c.check("its list says each story, its title and date", "Café crème".equals(titles.get("café-crème")), titles);
        List<String> backups = names(lib.resolve(".settings/backups"));
        c.check("no half-made backup is left beside it", backups != null && backups.stream().noneMatch(n -> n.endsWith(".part")), backups);
        List<String> sn = new ArrayList<>(BackupKit.unzip(make(s, false, false).data()).keySet());
        c.check("leaving out the old versions leaves out versions/ and backups/, nothing else", !sn.isEmpty() && sn.stream().noneMatch(n -> n.contains("/versions/") || n.contains("/backups/"))
                && sn.contains("stories/tale/data.json") && sn.stream().noneMatch(n -> n.startsWith("settings/")), sn);
        boolean own = true;
        for (String n : List.of("../../tale/data.json", "x.zip", "scriptorium-backup-1.zip")) own &= s.get("/api/backup/file?name=" + n).status() == 404;
        c.check("a backup is only sent by its own name", own);
        c.check("a stranger can neither make nor fetch nor send one", List.of(401, 403).contains(s.req("POST", "/api/backup/make", "{}", null, false, null).status())
                && List.of(401, 403).contains(s.req("GET", "/api/backup/file?name=" + r.get("name"), null, null, false, null).status())
                && List.of(401, 403).contains(send(s, data, false).status()) && s.req("POST", "/api/backup/make", "{}", Map.of("X-TL", "")).status() == 403);
        Map<String, Object> held = s.post("/api/test/call/tale", Py.map("op", "begin", "paths", new ArrayList<>(), "bases", new LinkedHashMap<>(), "writer", "Robin", "restored", "{}")).obj();
        BackupKit.Made busy = make(s);
        s.post("/api/test/call/tale", Py.map("op", "end", "lock", held.get("lock")));
        List<Object> skipped = new ArrayList<>();
        for (Object x : Py.asList(busy.answer().get("skipped"))) skipped.add(Py.get(x, "folder", null));
        c.check("a story being saved the whole time is named as left out, the others are backed up", skipped.equals(List.of("tale")) && busy.data() != null
                && !BackupKit.unzip(busy.data()).containsKey("stories/tale/data.json"), skipped);
    }

    private static void readingBack(Checks c, TestServer t, Path lib2, byte[] data, Map<String, Map<String, String>> keep) throws Exception {
        BackupKit.Sent p = send(t, data);
        Map<String, Map<String, Object>> rows = byFolder(p.answer().get("stories"));
        c.check("the preview lists the stories, their titles and dates, and that none is here yet", p.status() == 200 && rows.keySet().equals(keep.keySet())
                && "物語".equals(Py.get(rows.get("物語-ひとつ"), "title", null)) && Py.get(rows.get("tale"), "saved", null) instanceof String saved && SAVED.matcher(saved).matches()
                && rows.values().stream().noneMatch(x -> Py.truthy(x.get("exists")) || Py.truthy(x.get("damaged"))), rows);
        List<String> here = names(lib2);
        c.check("nothing is read back by the preview", here != null && here.stream().allMatch(n -> n.startsWith(".")), here);
        Map<String, Object> r = readBack(t, p.answer().get("token"), null, true);
        boolean whole = Py.truthy(r.get("ok"));
        for (Object x : Py.asList(r.get("stories"))) whole &= "added".equals(Py.get(x, "done", null));
        for (Map.Entry<String, Map<String, String>> f : keep.entrySet()) whole &= filesOf(lib2.resolve(f.getKey())).equals(f.getValue());
        c.check("every story comes back byte for byte (older layouts too)", whole, r);
        c.check("the settings come back when ticked, never the port", Map.of("requestsPerMinute", 5000L).equals(loadJson(lib2.resolve(".settings/configs/server.json")))
                && Map.of("maps", false).equals(loadJson(lib2.resolve(".settings/feature-flags.json"))));
        List<Object> listed = Py.asList(Kit.storiesListed(t).get("stories"));
        c.check("the stories read back are listed and open", listed.size() == 5 && t.get("/story/older/chart").status() == 200, listed.size());
        List<String> incoming = names(lib2.resolve(".settings/backup-incoming"));
        c.check("nothing is left half done beside the stories", !Files.exists(lib2.resolve(".reading-backup")) && incoming != null && incoming.isEmpty(), incoming);
        c.check("a backup read back once is no longer waiting", Boolean.FALSE.equals(readBack(t, p.answer().get("token")).get("ok")));
    }

    /** A file of the zip as JSON (null when it isn't there or isn't JSON). */
    static Object json(byte[] b) {
        if (b == null) return null;
        try {
            return Json.parse(new String(b, StandardCharsets.UTF_8));
        } catch (Json.Bad bad) {
            return null;
        }
    }
}
