package scriptorium.store;

import scriptorium.util.Computer;

import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;

/** Jobs on whole folders. Nothing here follows a shortcut (symbolic link). */
public final class FileTrees {
    private FileTrees() {}

    /** Only the newest keep items in folder whose names pass pick stay (their names sort by time); older files and folders are removed. */
    public static void keepNewest(Path folder, int keep, Predicate<String> pick) {
        List<String> all = new ArrayList<>();
        for (String n : Disk.names(folder)) if (pick.test(n)) all.add(n);
        for (int i = 0; i < all.size() - keep; i++) deleteTree(folder.resolve(all.get(i)));
    }

    /** Removes a file, or a folder with everything in it; a shortcut is removed itself, never what it points at. */
    public static void deleteTree(Path p) {
        try {
            if (Links.isFolder(p)) {
                for (String n : Disk.names(p)) deleteTree(p.resolve(n));
            }
            Disk.delete(p);
        } catch (IOException ignored) {
            // (as Python's rmtree(ignore_errors=True): what can't go stays)
        }
    }

    /** Copies a folder and everything in it; a shortcut is copied as a shortcut, never what it points at. */
    public static void copyTree(Path from, Path to) throws IOException {
        if (Links.isShortcut(from)) {
            copyShortcut(from, to);
        } else if (Files.isDirectory(from)) {
            Files.createDirectories(to);
            List<String> inside = new ArrayList<>();
            try (DirectoryStream<Path> ds = Files.newDirectoryStream(from)) {   // (a folder that can't be read fails the copy: never copied as empty)
                for (Path p : ds) inside.add(p.getFileName().toString());
            }
            for (String n : inside) copyTree(from.resolve(n), to.resolve(n));
        } else {
            Busy.retry(() -> { Files.copy(from, to, StandardCopyOption.COPY_ATTRIBUTES, LinkOption.NOFOLLOW_LINKS); });
        }
    }

    private static void copyShortcut(Path from, Path to) throws IOException {
        try {
            Files.createSymbolicLink(to, Files.readSymbolicLink(from));
        } catch (IOException e) {
            if (!Computer.WINDOWS) throw e;   // (Windows lets only some users make one, and Java can't copy a junction: it is left out, everything else is copied)
        }
    }

    /** Do both folders hold the same names, all the way down (shortcuts aside)? */
    static boolean sameNames(Path a, Path b) {
        if (!Links.isFolder(a)) return true;
        List<String> inA = new ArrayList<>(Disk.names(a));
        inA.removeIf(n -> Links.isShortcut(a.resolve(n)));
        return Disk.names(b).containsAll(inA) && inA.containsAll(Disk.names(b)) && inA.stream().allMatch(n -> sameNames(a.resolve(n), b.resolve(n)));
    }
}
