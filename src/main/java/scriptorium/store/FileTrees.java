package scriptorium.store;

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
            if (Files.isDirectory(p, LinkOption.NOFOLLOW_LINKS)) {
                for (String n : Disk.names(p)) deleteTree(p.resolve(n));
            }
            Files.deleteIfExists(p);
        } catch (IOException ignored) {
            // (as Python's rmtree(ignore_errors=True): what can't go stays)
        }
    }

    /** Copies a folder and everything in it; a shortcut is copied as a shortcut, never what it points at. */
    public static void copyTree(Path from, Path to) throws IOException {
        if (Files.isSymbolicLink(from)) {
            Files.createSymbolicLink(to, Files.readSymbolicLink(from));
        } else if (Files.isDirectory(from)) {
            Files.createDirectories(to);
            List<String> inside = new ArrayList<>();
            try (DirectoryStream<Path> ds = Files.newDirectoryStream(from)) {   // (a folder that can't be read fails the copy: never copied as empty)
                for (Path p : ds) inside.add(p.getFileName().toString());
            }
            for (String n : inside) copyTree(from.resolve(n), to.resolve(n));
        } else {
            Files.copy(from, to, StandardCopyOption.COPY_ATTRIBUTES, LinkOption.NOFOLLOW_LINKS);
        }
    }
}
