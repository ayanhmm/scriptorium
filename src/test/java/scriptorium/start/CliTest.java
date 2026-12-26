package scriptorium.start;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Sweep;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Stream;

import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeJson;
import static testsupport.StoryFixtures.writeLayout4;

/** Test group: cli. The command-line side (the same four checks the Python tool passes): --list and --viewable, no server. */
public final class CliTest {
    private CliTest() {}

    public static void run(Checks c) throws Exception {
        Path tmp = AppFolder.scratch();
        try {
            Path lib = tmp.resolve("lib");
            writeJson(lib.resolve("the-salt-road").resolve("data.json"), story());
            writeLayout4(lib.resolve("harbour-notes"), story("Harbour Notes"));
            List<String> lst = new ArrayList<>();
            for (String l : tool(lib, "--list").out().split("\\R")) if (l.contains("\t")) lst.add(l);
            Path out = tmp.resolve("viewable");
            Kit.Ran run = tool(lib, "--viewable", out.toString());
            Kit.Ran one = tool(lib, "--viewable", tmp.resolve("one").toString(), "--story", "harbour-notes");
            String html = text(out.resolve("the-salt-road-viewable.html"));
            String pieces = text(out.resolve("harbour-notes-viewable.html"));
            Set<String> folders = new TreeSet<>();
            for (String l : lst) folders.add(l.split("\t", -1)[0]);
            c.check("--list shows each story (folder and title)", lst.size() == 2 && folders.equals(Set.of("harbour-notes", "the-salt-road")) && String.join("\n", lst).contains("Harbour Notes"), lst);
            c.check("--viewable writes one viewable copy per story, into the folder asked for", run.code() == 0 && names(out).equals(List.of("harbour-notes-viewable.html", "the-salt-road-viewable.html")), run.code() + " " + names(out));
            c.check("a viewable copy has the story in it and is read-only (no server settings)", html.contains("Silver compass") && html.contains("var SERVER = null;"));
            c.check("a story kept in pieces goes into its copy whole, texts too (a copy can read nothing later)", pieces.contains("\"lazy\": false") && pieces.contains("bodies/"));
            c.check("--story picks one story", one.code() == 0 && names(tmp.resolve("one")).equals(List.of("harbour-notes-viewable.html")), one.code() + " " + names(tmp.resolve("one")));
            boolean written = false;
            for (String x : List.of("harbour-notes", "the-salt-road")) if (Files.exists(lib.resolve(x).resolve("story.html"))) written = true;
            c.check("nothing is written into the story folders by the tool", !written && !Files.exists(lib.resolve("the-salt-road").resolve("backups")));
        } finally {
            AppFolder.delete(tmp);
        }
    }

    /** The tool (run.sh, run.bat on Windows) with these arguments: what it printed to its output (its errors left out), and its code. */
    private static Kit.Ran tool(Path lib, String... args) throws IOException {
        List<String> cmd = new ArrayList<>(Kit.starter());
        cmd.addAll(List.of(args));
        ProcessBuilder b = new ProcessBuilder(cmd).redirectError(ProcessBuilder.Redirect.DISCARD);
        b.environment().put("SCRIPTORIUM_DATA_DIR", lib.toString());
        b.environment().put("SCRIPTORIUM_CLASSES", Kit.CLASSES);
        Kit.traced(b.environment());
        return Kit.ran(Sweep.keep(b.start()), 60);
    }

    private static String text(Path p) throws IOException { return Files.exists(p) ? Kit.read(p) : ""; }

    /** The names in a folder, sorted (none when it isn't there). */
    private static List<String> names(Path dir) throws IOException {
        if (!Files.isDirectory(dir)) return List.of();
        try (Stream<Path> l = Files.list(dir)) {
            return l.map(p -> p.getFileName().toString()).sorted().toList();
        }
    }
}
