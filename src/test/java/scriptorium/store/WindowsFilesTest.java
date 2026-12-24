package scriptorium.store;

import testsupport.AppFolder;
import testsupport.Checks;

import java.io.IOException;
import java.nio.file.AccessDeniedException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.util.function.Predicate;

/** Test group: windows_files. Tried on any computer with stand-ins; WindowsOnly has what needs the real thing. */
public final class WindowsFilesTest {
    private WindowsFilesTest() {}

    private static final int[] SHORT = {1, 1, 1};

    public static void run(Checks c) throws Exception {
        busy(c);
        Path scratch = AppFolder.scratch();
        try {
            shortcuts(c, scratch);
            bin(c, scratch);
            if (System.getProperty("os.name").startsWith("Windows")) WindowsOnly.run(c, scratch);
        } finally {
            AppFolder.delete(scratch);
        }
    }

    private static void busy(Checks c) throws IOException {
        int[] tries = {0};
        String got = Busy.retry(() -> {
            if (++tries[0] < 3) throw new AccessDeniedException("data.json");
            return "saved";
        }, SHORT);
        c.check("a file held for a moment is tried again until it is free", got.equals("saved") && tries[0] == 3, tries[0]);
        c.check("one held for long gives up, and says why in words", said(new AccessDeniedException("data.json"), SHORT, tries).contains("another program is using data.json") && tries[0] == 4, tries[0]);
        said(new NoSuchFileException("data.json"), SHORT, tries);
        c.check("a file that isn't there is no reason to wait", tries[0] == 1, tries[0]);
        said(new AccessDeniedException("data.json"), new int[0], tries);
        c.check("on a Mac there is one try", tries[0] == 1, tries[0]);
    }

    private static String said(IOException each, int[] waits, int[] tries) {
        tries[0] = 0;
        try {
            Busy.retry(() -> {
                tries[0]++;
                throw each;
            }, waits);
            return "";
        } catch (IOException e) {
            return String.valueOf(e.getMessage());
        }
    }

    private static void shortcuts(Checks c, Path scratch) throws IOException {
        Path real = Files.createDirectories(scratch.resolve("real/inner")), link = scratch.resolve("link");
        Files.createSymbolicLink(link, scratch.resolve("real"));
        c.check("a folder that is really somewhere else is known by where it is", Links.leadsElsewhere(link) && !Links.leadsElsewhere(real) && !Links.leadsElsewhere(link.resolve("inner")));
        c.check("a shortcut is no folder of the story", !Links.isFolder(link) && Links.isShortcut(link) && Links.isFolder(real));
        c.check("a path inside a story is written with /", Disk.inside(scratch, real).equals("real/inner"));
    }

    private static void bin(Checks c, Path scratch) throws IOException {
        Path stories = scratch.resolve("stories"), bin = Files.createDirectories(scratch.resolve("bin/S-1-5")).getParent(), kept = stories.resolve("deleted-stories");
        Predicate<Path> takes = p -> moved(p, bin.resolve("S-1-5/$RABC")), loses = p -> { FileTrees.deleteTree(p); return true; }, refuses = p -> false;
        Path a = story(stories, "a");
        c.check("a story the Recycle Bin took leaves nothing behind", Trash.recycle(a, bin, takes) && !Files.exists(a) && !Files.exists(kept));
        Path b = story(stories, "b");
        c.check("one Windows deleted for good instead is kept whole beside the stories", Trash.recycle(b, bin, loses) && !Files.exists(b) && Files.exists(kept.resolve("b/data.json")) && Files.exists(kept.resolve("b/entries/char--Mira.json")));
        Path d = story(stories, "d");
        c.check("one the bin refuses stays where it is, with no copy", !Trash.recycle(d, bin, refuses) && Files.exists(d.resolve("data.json")) && !Files.exists(kept.resolve("d")));
        c.check("with no bin (a network drive) nothing is tried", !Trash.recycle(d, scratch.resolve("none"), loses) && Files.exists(d.resolve("data.json")));
        Trash.keepBeside(d);
        Trash.keepBeside(story(stories, "d"));
        c.check("kept stories of one name each get a name of their own", Files.exists(kept.resolve("d/data.json")) && Files.exists(kept.resolve("d 2/data.json")) && !Files.exists(d));
    }

    static Path story(Path stories, String name) throws IOException {
        Files.createDirectories(stories.resolve(name).resolve("entries"));
        Files.writeString(stories.resolve(name).resolve("data.json"), "{}");
        Files.writeString(stories.resolve(name).resolve("entries/char--Mira.json"), "{}");
        return stories.resolve(name);
    }

    private static boolean moved(Path from, Path to) {
        try {
            Files.move(from, to);
            return true;
        } catch (IOException e) {
            return false;
        }
    }
}
