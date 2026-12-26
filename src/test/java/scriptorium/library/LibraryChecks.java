package scriptorium.library;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.map;
import static testsupport.StoryFixtures.loadJson;
import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.with;
import static testsupport.StoryFixtures.writeLayout4;

/** Test group: library. The stories screen: what it lists, the cards it keeps, and New, Rename, Duplicate and Delete. */
final class LibraryChecks {
    private LibraryChecks() {}

    private static final Pattern VERSION = Pattern.compile("\\d{8}-\\d{6}-([0-9a-f]{16})-(0|[0-9a-f+]+)\\.json");

    static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch(), home = AppFolder.scratch();
        try {
            Files.createDirectories(home.resolve(".Trash"));
            writeJson(lib.resolve("data.json"), story("An Older Single Story"));   // the layout before there were several stories
            writeJson(lib.resolve("backups/data-20260101-000000.json"), story("An Older Single Story"));
            writeJson(lib.resolve("the-salt-road/data.json"), story());
            writeJson(lib.resolve("रामायण (old) — notes/data.json"), story("Devanagari folder"));
            writeJson(lib.resolve(".hidden/data.json"), story("Hidden one"));
            writeLayout4(lib.resolve("in-pieces"), story("In Pieces"));
            Files.write(Files.createDirectories(lib.resolve("in-pieces/images")).resolve("img-1.png"), "\u0089PNG fake".getBytes(StandardCharsets.ISO_8859_1));
            try (TestServer s = TestServer.start(lib, Map.of("HOME", home.toString()))) {
                listing(c, s, lib);
                created(c, s, lib);
                changed(c, s, lib, home);
            }
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(home);
        }
    }

    private static List<Map<String, Object>> stories(TestServer s) throws IOException {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object x : asList(Kit.storiesListed(s).get("stories"))) out.add(asMap(x));
        return out;
    }

    private static List<Object> titles(TestServer s) throws IOException { return stories(s).stream().map(x -> x.get("title")).toList(); }

    private static void listing(Checks c, TestServer s, Path lib) throws IOException {
        List<Map<String, Object>> listed = stories(s);
        List<Object> folders = listed.stream().map(x -> x.get("folder")).toList();
        c.check("the older single story was moved into a folder of its own when the server started, with its backups", folders.contains("an-older-single-story") && !Files.exists(lib.resolve("data.json")) && Files.isRegularFile(lib.resolve("an-older-single-story/backups/data-20260101-000000.json")));
        c.check("the stories screen lists every story, a folder with any letters too (not one starting with a dot)", sorted(folders).equals(sorted(List.of("an-older-single-story", "the-salt-road", "रामायण (old) — notes", "in-pieces"))), folders);
        Map<String, Object> card = asMap(loadJson(lib.resolve("the-salt-road/card.json"), Map.of()));
        Object saved = card.remove("saved");
        c.check("listing writes a small card.json: version, folder, title, number of chapters, when last saved, and nothing else", saved instanceof Long && card.equals(map("v", 1L, "folder", "the-salt-road", "title", "The Salt Road", "chapters", 8L)), card);
        c.check("a story kept in pieces gets its chapters from its own chapters file", Long.valueOf(8).equals(asMap(loadJson(lib.resolve("in-pieces/card.json"), Map.of())).get("chapters")));
        c.check("each card says when the story was changed", listed.stream().allMatch(x -> x.get("modified") instanceof Long m && m > 1.7e12));
        c.check("the list carries no counts of characters, scenes or words", listed.stream().allMatch(x -> List.of(List.of("chapters", "folder", "modified", "title"), List.of("chapters", "created", "folder", "modified", "title")).contains(sorted(x.keySet()))));
        Path cp = lib.resolve("the-salt-road/card.json");
        writeJson(cp, with(card, "title", "From the card"));
        c.check("the card is trusted: the stories screen does not open the story to draw its card", titles(s).contains("From the card"));
        writeJson(cp, with(with(card, "folder", "another-story"), "title", "A copied card"));
        List<Object> t = titles(s);
        c.check("a card that names another folder (copied by hand) is ignored and made again", !t.contains("A copied card") && t.contains("The Salt Road") && "the-salt-road".equals(asMap(loadJson(cp, Map.of())).get("folder")));
        Files.writeString(cp, "not json {");
        c.check("a damaged card is made again", titles(s).contains("The Salt Road") && Long.valueOf(1).equals(asMap(loadJson(cp, Map.of())).get("v")));
        Files.delete(cp);
        c.check("a missing card is made again", titles(s).contains("The Salt Road") && Files.exists(cp));
    }

    private static void created(Checks c, TestServer s, Path lib) throws IOException {
        var r = s.shelf(map("type", "new", "title", "  Fresh One  "));
        Map<String, Object> d = loadJson(lib.resolve("fresh-one/data.json")), meta = asMap(d.get("meta"));
        Map<String, Object> card = asMap(loadJson(lib.resolve("fresh-one/card.json"), Map.of()));
        card.remove("saved");
        card.remove("created");
        c.check("New story makes a folder named from the title, with an empty story and its card, and says to open it", r.status() == 200 && r.obj().equals(map("open", "fresh-one")) && Long.valueOf(4).equals(d.get("version")) && "Fresh One".equals(meta.get("title"))
                && List.of().equals(d.get("moments")) && List.of().equals(d.get("entities")) && card.equals(map("v", 1L, "folder", "fresh-one", "title", "Fresh One", "chapters", 0L)), r.text() + " " + card);
        c.check("a new story's meta has its title, a fresh id and no saved time", Stream.of("saved", "id", "rev", "source").allMatch(k -> "".equals(meta.get(k))) && Long.valueOf(1).equals(meta.get("nextId")), meta);
        c.check("a second story of the same name gets a folder of its own (fresh-one-2)", s.shelf(map("type", "new", "title", "Fresh One")).obj().equals(map("open", "fresh-one-2")));
        s.shelf(map("type", "new", "title", "With Examples", "demo", true));
        Map<String, Object> dd = loadJson(lib.resolve("with-examples/data.json")), demo = loadJson(Kit.HOME.resolve("src/main/resources/configs/demo-story.json"));
        int ents = asList(demo.get("entities")).size(), moms = asList(demo.get("moments")).size();
        c.check("New story with the example box ticked starts with the example's names", "With Examples".equals(asMap(dd.get("meta")).get("title")) && asList(dd.get("entities")).size() == ents && ents > 0 && asList(dd.get("moments")).size() == moms && moms > 0);
        String open = String.valueOf(s.shelf(map("type", "new", "title", "   ")).obj().get("open"));
        c.check("a story with no title is called Untitled story", "Untitled story".equals(asMap(loadJson(lib.resolve(open).resolve("data.json")).get("meta")).get("title")) && open.equals("untitled-story"), open);
        open = String.valueOf(s.shelf(map("type", "new", "title", "Ünïcødé — Ärc ✨ " + "x".repeat(200))).obj().get("open"));
        // (ø has no plain-letter form, as in the other versions)
        c.check("a folder name is plain letters, digits and dashes (40 at most), the title as written (120 at most)", open.matches("[a-z0-9-]{1,40}") && open.startsWith("unicde-arc"), open);
        c.check("a title with < is kept as written in the file (no escapes)", "a-b-title".equals(s.shelf(map("type", "new", "title", "A <b> title")).obj().get("open")) && Kit.read(lib.resolve("a-b-title/data.json")).contains("\"A <b> title\""));
    }

    private static void changed(Checks c, TestServer s, Path lib, Path home) throws IOException {
        // rename
        var a = s.shelf(map("type", "rename", "folder", "the-salt-road", "title", "The Salt Road, renamed")).obj();
        c.check("Rename changes the title in the story and on its card; the folder keeps its name", a.equals(map("ok", true)) && "The Salt Road, renamed".equals(asMap(loadJson(lib.resolve("the-salt-road/data.json")).get("meta")).get("title"))
                && "The Salt Road, renamed".equals(asMap(loadJson(lib.resolve("the-salt-road/card.json"), Map.of())).get("title")), a);
        c.check("renaming a story in the older single file keeps it whole first (before-rename)", names(lib.resolve("the-salt-road/backups")).stream().anyMatch(n -> n.endsWith("-before-rename.json")));
        s.shelf(map("type", "rename", "folder", "in-pieces", "title", "In Pieces, renamed"));
        List<String> names = names(lib.resolve("in-pieces/versions/data"));
        List<Matcher> logged = names.stream().map(VERSION::matcher).toList();
        boolean allLogged = logged.stream().allMatch(Matcher::matches);
        byte[] now = Files.readAllBytes(lib.resolve("in-pieces/data.json"));
        String fp = Kit.sha256(now).substring(0, 16);
        boolean built = false;
        List<String> logs = new ArrayList<>();
        if (allLogged) {
            for (Matcher o : logged) logs.add(o.group(1));
            List<String> others = logs.stream().filter(x -> !x.equals(fp)).toList();
            for (Matcher m : logged) built |= m.group(1).equals(fp) && others.contains(m.group(2));
        }
        Object parent = Py.get(BasicsTest.parsed(new String(now, StandardCharsets.UTF_8)), "_parent", null);
        c.check("renaming a story kept in pieces keeps the old title's version and logs the new one as built on it (no lost save)", names.size() == 2 && allLogged && built && logs.contains(parent), names);
        String hour = ZonedDateTime.now(ZoneOffset.UTC).format(DateTimeFormatter.ofPattern("yyyyMMdd-HH"));
        c.check("versions are named by the time in UTC", !names.isEmpty() && names.get(names.size() - 1).startsWith(hour), names);
        c.check("an empty title is refused", s.shelf(map("type", "rename", "folder", "in-pieces", "title", "  ")).obj().equals(map("ok", false)));
        // duplicate
        a = s.shelf(map("type", "duplicate", "folder", "in-pieces")).obj();
        Path cp2 = lib.resolve("in-pieces-renamed-copy");
        Map<String, Object> copied = asMap(loadJson(cp2.resolve("data.json")).get("meta"));
        c.check("Duplicate makes \"… copy\" with every piece and picture, and its card keeps the chapters", a.equals(map("ok", true)) && Files.isDirectory(cp2) && "In Pieces, renamed copy".equals(copied.get("title")) && names(cp2.resolve("bodies")).equals(names(lib.resolve("in-pieces/bodies")))
                && Files.isRegularFile(cp2.resolve("images/img-1.png")) && Long.valueOf(8).equals(asMap(loadJson(cp2.resolve("card.json"), Map.of())).get("chapters")), a);
        c.check("the copy is a new story: no id or rev carried over", "".equals(copied.get("id")) && "".equals(copied.get("rev")));
        Path link = Files.createSymbolicLink(lib.resolve("the-salt-road/images"), home.resolve(".Trash"));
        Object error = s.shelf(map("type", "duplicate", "folder", "the-salt-road")).obj().get("error");
        c.check("a story whose folder holds a shortcut is not copied (nothing goes through it), and the stories screen is told why", error instanceof String e && e.contains("shortcut") && !Files.exists(lib.resolve("the-salt-road-renamed-copy")), error);
        Files.delete(link);
        // delete
        a = s.shelf(map("type", "delete", "folder", "fresh-one-2")).obj();
        c.check("Delete moves the story to the Trash, whole", a.equals(map("ok", true)) && !Files.exists(lib.resolve("fresh-one-2")) && Kit.inTrash(home, "fresh-one-2"), a);
        s.shelf(map("type", "new", "title", "Fresh One"));
        s.shelf(map("type", "delete", "folder", "fresh-one-2"));
        c.check("a second story of the same name in the Trash gets a name of its own", Kit.inTrash(home, "fresh-one-2 2"));
        // what is refused
        c.check("a folder that is not a story is refused", s.shelf(map("type", "rename", "folder", "nope", "title", "x")).status() == 404 && s.shelf(map("type", "delete", "folder", "../" + lib.getFileName())).status() == 404
                && s.shelf(map("type", "delete", "folder", ".hidden")).status() == 404);
        c.check("an unknown request, or one that is not JSON, is refused", s.post("/api/stories/in-pieces/explode", map()).status() == 404 && s.post("/api/stories", "not json").status() == 400);
        List<String> loose = new ArrayList<>();
        for (String n : names(lib)) if (!Files.isDirectory(lib.resolve(n))) loose.add(n);
        c.check("the stories folder outside a story is never written to", loose.isEmpty(), loose);
    }

    /** os.listdir, sorted; none when the folder isn't there. */
    static List<String> names(Path dir) throws IOException {
        if (!Files.isDirectory(dir)) return List.of();
        try (Stream<Path> s = Files.list(dir)) {
            return s.map(p -> p.getFileName().toString()).sorted().toList();
        }
    }

    private static List<String> sorted(java.util.Collection<?> l) { return l.stream().map(String::valueOf).sorted().toList(); }
}
