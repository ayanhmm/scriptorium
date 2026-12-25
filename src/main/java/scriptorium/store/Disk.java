package scriptorium.store;

import scriptorium.util.Json;
import scriptorium.util.Texts;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.nio.file.attribute.BasicFileAttributes;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.function.Function;

/**
 * Small file jobs every part uses. Nothing here follows a shortcut (symbolic link) when it writes, moves or removes:
 * one could point anywhere on this computer. A file another program holds for a moment is tried again (Busy).
 */
public final class Disk {
    private Disk() {}

    /** The file's bytes, or null when it isn't there or can't be read. */
    public static byte[] readBytes(Path p) {
        try {
            byte[] data = Busy.retry(() -> {
                try (java.io.InputStream in = Files.newInputStream(p, LinkOption.NOFOLLOW_LINKS)) {   // (review 2026-12-09 #21: a story's file that is a shortcut is not read through)
                    return in.readAllBytes();
                }
            });
            ReadCounter.one();
            return data;
        } catch (IOException | SecurityException e) {
            return null;
        }
    }

    /** Opens a file to read it a little at a time (never through a shortcut; a file another program holds is tried again). */
    public static java.io.InputStream open(Path p) throws IOException {
        java.io.InputStream in = Busy.retry(() -> Files.newInputStream(p, LinkOption.NOFOLLOW_LINKS));
        ReadCounter.one();
        return in;
    }

    /** Makes a new file to write a little at a time; it must not be there yet (never through a shortcut). */
    public static OutputStream create(Path p) throws IOException {
        return Busy.retry(() -> Files.newOutputStream(p, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE, LinkOption.NOFOLLOW_LINKS));
    }

    /** A file of the app's own (an icon, a picture): its bytes, counted like every read. */
    public static byte[] allBytes(Path p) throws IOException {
        byte[] data = Files.readAllBytes(p);
        ReadCounter.one();
        return data;
    }

    /** The file as text, or null when it isn't there, can't be read, or isn't UTF-8. */
    public static String readText(Path p) { return Texts.utf8(readBytes(p)); }

    /** The file as a JSON object, or null. */
    public static java.util.Map<String, Object> readObject(Path p) { return Json.object(readText(p)); }

    /**
     * Writes the file whole, or not at all: into path.tmp first (made afresh: a leftover, or a shortcut someone put in
     * its place, is taken away first and never followed), then moved into place in one step.
     */
    public static void writeAtomic(Path dest, byte[] data) throws IOException {
        Path tmp = dest.resolveSibling(dest.getFileName() + ".tmp");
        delete(tmp);   // (removes a shortcut itself, never what it points at)
        writeNew(tmp, data);
        Busy.retry(() -> { Files.move(tmp, dest, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE); });
    }

    public static void writeAtomic(Path dest, String text) throws IOException { writeAtomic(dest, text.getBytes(StandardCharsets.UTF_8)); }

    /** Writes a new file that must not be there yet (never through a shortcut). */
    public static void writeNew(Path dest, byte[] data) throws IOException {
        try (OutputStream o = Busy.retry(() -> Files.newOutputStream(dest, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE, LinkOption.NOFOLLOW_LINKS))) {
            o.write(data);
        }
    }

    /** Removes a file, a shortcut itself or an empty folder, if it is there. */
    public static void delete(Path p) throws IOException { Busy.retry(() -> { Files.deleteIfExists(p); }); }

    /** Gives a file or a folder another place on the same disk, in one step (a file there already is replaced; look first). */
    public static void move(Path from, Path to) throws IOException {
        Busy.retry(() -> { Files.move(from, to, StandardCopyOption.ATOMIC_MOVE); });
    }

    /** Where p is inside folder, as the story format and the pages write it: with / on every computer. */
    public static String inside(Path folder, Path p) {
        List<String> parts = new ArrayList<>();
        for (Path part : folder.relativize(p)) parts.add(part.toString());
        return String.join("/", parts);
    }

    /** "ms:size", the stamp a file is compared by before it is written (null when it isn't there). The same stamp every version gives. */
    public static String stamp(Path p) {
        try {
            BasicFileAttributes a = Files.readAttributes(p, BasicFileAttributes.class);
            return a.lastModifiedTime().toMillis() + ":" + a.size();
        } catch (IOException e) {
            return null;
        }
    }

    /** The first of first, nth(2), nth(3)… that nothing is using yet. */
    public static Path freePath(Path first, Function<Integer, Path> nth) {
        Path p = first;
        for (int n = 2; Files.exists(p, LinkOption.NOFOLLOW_LINKS); n++) p = nth.apply(n);
        return p;
    }

    /** The names in a folder, sorted (none when it isn't a folder, or is a shortcut to one). */
    public static List<String> names(Path dir) {
        List<String> out = new ArrayList<>();
        if (!Links.isFolder(dir)) return out;
        try (DirectoryStream<Path> ds = Files.newDirectoryStream(dir)) {
            for (Path p : ds) out.add(p.getFileName().toString());
        } catch (IOException e) {
            return out;
        }
        Collections.sort(out);
        return out;
    }

    /** Is this a plain file (not a shortcut)? */
    public static boolean isFile(Path p) { return Files.isRegularFile(p, LinkOption.NOFOLLOW_LINKS); }

    /** Makes a folder and the ones above it, unless there; a shortcut in the way is an error (review 2026-12-09 #4: it was followed). */
    public static void mkdirs(Path p) throws IOException {
        if (Links.isShortcut(p)) throw new IOException(p.getFileName() + " is a shortcut (symbolic link), so nothing is written into it");
        try {
            Files.createDirectories(p);
        } catch (FileAlreadyExistsException e) {
            if (!Files.isDirectory(p)) throw e;
        }
    }
}
