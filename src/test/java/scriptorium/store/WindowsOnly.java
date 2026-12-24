package scriptorium.store;

import testsupport.Checks;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** What only a real Windows can show: its junctions, a file another program holds, its Recycle Bin. */
final class WindowsOnly {
    private WindowsOnly() {}

    static void run(Checks c, Path scratch) throws Exception {
        Path outside = Files.createDirectories(scratch.resolve("outside")), story = WindowsFilesTest.story(scratch.resolve("win"), "tale"), junction = story.resolve("images");
        Files.writeString(outside.resolve("precious.txt"), "not the story's");
        int made = new ProcessBuilder("cmd", "/d", "/c", "mklink", "/J", junction.toString(), outside.toString()).inheritIO().start().waitFor();
        c.check("(a junction could be made)", made == 0);
        c.check("a junction is a shortcut, a plain folder is not", Links.isShortcut(junction) && !Links.isShortcut(story) && !Links.isShortcut(story.resolve("entries")));
        FileTrees.copyTree(story, scratch.resolve("win/copy"));
        c.check("a copy leaves the junction out, and has the rest", !Files.exists(scratch.resolve("win/copy/images")) && Files.exists(scratch.resolve("win/copy/entries/char--Mira.json")));
        FileTrees.deleteTree(story);
        c.check("removing a folder takes the junction away, never what it points at", !Files.exists(story) && Files.exists(outside.resolve("precious.txt")));

        Path held = scratch.resolve("held.json");
        Files.writeString(held, "old");
        Process holder = new ProcessBuilder("powershell", "-NoProfile", "-Command",
                "$f=[IO.File]::Open('" + held.toString().replace("'", "''") + "','Open','Read','None');[Console]::Out.WriteLine('held');Start-Sleep -Milliseconds 700;$f.Close()").start();
        holder.inputReader().readLine();
        c.check("(the file is held: it can't be read at once)", !readable(held));
        Disk.writeAtomic(held, "new");
        c.check("a file another program holds for a moment is saved all the same", "new".equals(Disk.readText(held)));
        holder.waitFor();

        Path gone = WindowsFilesTest.story(scratch.resolve("win"), "Gone");
        c.check("a deleted story leaves the stories folder", Trash.take(gone) && !Files.exists(gone));
        System.out.println("     (it went to " + (Files.exists(scratch.resolve("win/deleted-stories/Gone/data.json")) ? "deleted-stories" : "the Recycle Bin") + ")");
    }

    private static boolean readable(Path p) {
        try {
            Files.readAllBytes(p);
            return true;
        } catch (IOException e) {
            return false;
        }
    }
}
