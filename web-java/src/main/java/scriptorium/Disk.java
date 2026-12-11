package scriptorium;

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
import java.util.function.Predicate;

/**
 * Small file jobs every part uses. Nothing here follows a shortcut (symbolic link) when it writes, moves or removes:
 * one could point anywhere on this Mac.
 */
public final class Disk {
    private Disk() {}

    private static final DateTimeFormatter NAME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");
    private static final DateTimeFormatter CLOCK = DateTimeFormatter.ofPattern("HH:mm:ss");
    private static final DateTimeFormatter ISO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    /** The time as backups are named: yyyyMMdd-HHmmss (local time). */
    public static String timeName() { return LocalDateTime.now().format(NAME); }

    /** The time as versions are named: the same, in UTC (writers in other time zones share a story's versions, and the newest must sort last for all). */
    public static String utcTimeName() { return LocalDateTime.now(ZoneOffset.UTC).format(NAME); }

    /** The time of day a save answers with (HH:mm:ss). */
    public static String clock() { return LocalDateTime.now().format(CLOCK); }

    /** Now, as yyyy-MM-ddTHH:mm:ss (local time). */
    public static String isoNow() { return LocalDateTime.now().format(ISO); }

    /** The file's bytes, or null when it isn't there or can't be read. */
    public static byte[] readBytes(Path p) {
        try (java.io.InputStream in = Files.newInputStream(p, LinkOption.NOFOLLOW_LINKS)) {   // (review 2026-12-09 #21: a story's file that is a shortcut is not read through)
            byte[] data = in.readAllBytes();
            ReadCounter.one();
            return data;
        } catch (IOException | SecurityException e) {
            return null;
        }
    }

    /** A file of the app's own (an icon, a picture): its bytes, counted like every read. */
    public static byte[] allBytes(Path p) throws IOException {
        byte[] data = Files.readAllBytes(p);
        ReadCounter.one();
        return data;
    }

    /** Bytes as text, or null when there are none or they aren't UTF-8. */
    public static String utf8(byte[] data) {
        if (data == null) return null;
        try {
            return StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(data)).toString();
        } catch (CharacterCodingException e) {
            return null;
        }
    }

    /** The file as text, or null when it isn't there, can't be read, or isn't UTF-8. */
    public static String readText(Path p) { return utf8(readBytes(p)); }

    /** The file as a JSON object, or null. */
    public static java.util.Map<String, Object> readObject(Path p) { return Json.object(readText(p)); }

    /**
     * Writes the file whole, or not at all: into path.tmp first (made afresh: a leftover, or a shortcut someone put in
     * its place, is taken away first and never followed), then moved into place in one step.
     */
    public static void writeAtomic(Path dest, byte[] data) throws IOException {
        Path tmp = dest.resolveSibling(dest.getFileName() + ".tmp");
        Files.deleteIfExists(tmp);   // (removes a shortcut itself, never what it points at)
        try (OutputStream o = Files.newOutputStream(tmp, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE, LinkOption.NOFOLLOW_LINKS)) {
            o.write(data);
        }
        Files.move(tmp, dest, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    public static void writeAtomic(Path dest, String text) throws IOException { writeAtomic(dest, text.getBytes(StandardCharsets.UTF_8)); }

    /** Writes a new file that must not be there yet (never through a shortcut). */
    public static void writeNew(Path dest, byte[] data) throws IOException {
        try (OutputStream o = Files.newOutputStream(dest, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE, LinkOption.NOFOLLOW_LINKS)) {
            o.write(data);
        }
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

    /** The names in a folder, sorted (none when it isn't a folder). */
    public static List<String> names(Path dir) {
        List<String> out = new ArrayList<>();
        if (!Files.isDirectory(dir, LinkOption.NOFOLLOW_LINKS)) return out;
        try (DirectoryStream<Path> ds = Files.newDirectoryStream(dir)) {
            for (Path p : ds) out.add(p.getFileName().toString());
        } catch (IOException e) {
            return out;
        }
        Collections.sort(out);
        return out;
    }

    /** Only the newest keep items in folder whose names pass pick stay (their names sort by time); older files and folders are removed. */
    public static void keepNewest(Path folder, int keep, Predicate<String> pick) {
        List<String> all = new ArrayList<>();
        for (String n : names(folder)) if (pick.test(n)) all.add(n);
        for (int i = 0; i < all.size() - keep; i++) deleteTree(folder.resolve(all.get(i)));
    }

    /** Removes a file, or a folder with everything in it; a shortcut is removed itself, never what it points at. */
    public static void deleteTree(Path p) {
        try {
            if (Files.isDirectory(p, LinkOption.NOFOLLOW_LINKS)) {
                for (String n : names(p)) deleteTree(p.resolve(n));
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

    /** Is this a plain file (not a shortcut)? */
    public static boolean isFile(Path p) { return Files.isRegularFile(p, LinkOption.NOFOLLOW_LINKS); }

    /** The text cut to at most n characters, never in the middle of one (an emoji is two Java chars: review 2026-12-09 #25). */
    public static String cut(String s, int n) {
        if (s.codePointCount(0, s.length()) <= n) return s;
        return s.substring(0, s.offsetByCodePoints(0, n));
    }

    /** Makes a folder and the ones above it, unless there; a shortcut in the way is an error (review 2026-12-09 #4: it was followed). */
    public static void mkdirs(Path p) throws IOException {
        if (Files.isSymbolicLink(p)) throw new IOException(p.getFileName() + " is a shortcut (symbolic link), so nothing is written into it");
        try {
            Files.createDirectories(p);
        } catch (FileAlreadyExistsException e) {
            if (!Files.isDirectory(p)) throw e;
        }
    }
}
