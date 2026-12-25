package scriptorium.store.dao.backup;

import scriptorium.store.Disk;
import scriptorium.store.FileTrees;
import scriptorium.store.Links;
import scriptorium.store.Trash;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * The files of Site Settings ▸ Storage ▸ Back up everything and Read a backup back. Made backups wait in
 * {@code <stories>/.settings/backups/}, sent ones in {@code .settings/backup-incoming/}; a story being read back is put
 * together in {@code <stories>/.reading-backup/<token>/new/} and a story it replaces is moved aside to {@code …/old/}
 * (names that start with a dot are never listed as stories). Nothing here follows a shortcut.
 */
public final class WholeBackupDao {
    /** The settings a backup may carry, as paths inside the stories folder (the zip has them under settings/, without ".settings/"). */
    public static final List<String> SETTINGS = List.of("configs/server.json", "configs/addresses.json", "feature-flags.json");
    private static final String MADE = "backups", INCOMING = "backup-incoming", READING = ".reading-backup";

    private final Path library;

    public WholeBackupDao(Path library) { this.library = library; }

    private Path settings() { return library.resolve(".settings"); }

    private Path made() { return settings().resolve(MADE); }

    private Path incoming() { return settings().resolve(INCOMING); }

    private Path reading(String token) { return library.resolve(READING).resolve(token); }

    // ----- the stories as they are

    /** The story folders: real folders (not shortcuts, no dot at the start) with a data.json. */
    public List<String> storyFolders() {
        List<String> out = new ArrayList<>();
        for (String n : Disk.names(library)) if (!n.startsWith(".") && Links.isFolder(library.resolve(n)) && Disk.isFile(library.resolve(n).resolve("data.json"))) out.add(n);
        return out;
    }

    public Path story(String folder) { return library.resolve(folder); }

    /** Is anything at all (a story, a file, a shortcut) called this in the stories folder? */
    public boolean taken(String folder) { return Files.exists(library.resolve(folder), LinkOption.NOFOLLOW_LINKS); }

    /**
     * The story's files to back up, as paths inside its folder with "/": no lock, presence or other dot file, no temporary
     * file, no log, no shortcut; without its old versions (versions/ and backups/) when they are left out.
     */
    public List<String> storyFiles(String folder, boolean oldVersions) {
        List<String> out = new ArrayList<>();
        walk(library.resolve(folder), "", oldVersions, out);
        return out;
    }

    private static void walk(Path dir, String rel, boolean oldVersions, List<String> out) {
        for (String n : Disk.names(dir)) {
            Path p = dir.resolve(n);
            if (left(n) || Links.isShortcut(p)) continue;
            if (rel.isEmpty() && !oldVersions && (n.equals("versions") || n.equals("backups"))) continue;
            if (Links.isFolder(p)) walk(p, rel + n + "/", oldVersions, out);
            else if (Disk.isFile(p)) out.add(rel + n);
        }
    }

    /** A name a backup leaves out wherever it is: dot files (the lock, presence, restore folders), temporary files and logs. */
    public static boolean left(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        return n.startsWith(".") || n.endsWith(".tmp") || n.endsWith(".part") || n.endsWith("~") || n.endsWith(".log") || n.equals("thumbs.db") || n.equals("desktop.ini");
    }

    /** data.json's text as it is (null when it isn't there or isn't UTF-8). */
    public String dataText(String folder) { return Disk.readText(library.resolve(folder).resolve("data.json")); }

    public InputStream open(String folder, String rel) throws IOException { return Disk.open(library.resolve(folder).resolve(rel)); }

    public long modified(String folder, String rel) throws IOException { return Files.getLastModifiedTime(library.resolve(folder).resolve(rel), LinkOption.NOFOLLOW_LINKS).toMillis(); }

    /** One of the settings files (SETTINGS), or null. */
    public byte[] setting(String rel) { return SETTINGS.contains(rel) ? Disk.readBytes(settings().resolve(rel)) : null; }

    public void writeSetting(String rel, byte[] data) throws IOException {
        if (!SETTINGS.contains(rel)) throw new IOException("not a setting");
        Path p = settings().resolve(rel);
        Disk.mkdirs(p.getParent());
        Disk.writeAtomic(p, data);
    }

    // ----- backups made here

    /** A new file for a backup being made: name.part (a leftover is taken away first). */
    public OutputStream newPart(String name) throws IOException {
        Disk.mkdirs(made());
        Disk.delete(made().resolve(name + ".part"));
        return Disk.create(made().resolve(name + ".part"));
    }

    public Path part(String name) { return made().resolve(name + ".part"); }

    /** The checked .part gets its own name, in one step; only the newest few backups stay. */
    public void finish(String name, int keep) throws IOException {
        Disk.move(made().resolve(name + ".part"), made().resolve(name));
        FileTrees.keepNewest(made(), keep, n -> n.startsWith("scriptorium-backup-") && n.endsWith(".zip"));
    }

    /** Backups left half made by a stop part way (name.part) go. */
    public void dropParts() {
        for (String n : Disk.names(made())) if (n.endsWith(".part")) FileTrees.deleteTree(made().resolve(n));
    }

    public void dropPart(String name) {
        FileTrees.deleteTree(made().resolve(name + ".part"));
    }

    /** A finished backup, or null when there is no such file. */
    public Path madeFile(String name) {
        Path p = made().resolve(name);
        return Disk.isFile(p) ? p : null;
    }

    // ----- backups sent to be read back

    public OutputStream newIncoming(String token) throws IOException {
        Disk.mkdirs(incoming());
        return Disk.create(incoming().resolve(token + ".zip"));
    }

    /** A backup that was sent, or null. */
    public Path incomingFile(String token) {
        Path p = incoming().resolve(token + ".zip");
        return Disk.isFile(p) ? p : null;
    }

    public void dropIncoming(String token) { FileTrees.deleteTree(incoming().resolve(token + ".zip")); }

    /** Sent backups older than maxAgeMs go. */
    public void cleanIncoming(long maxAgeMs) {
        long old = System.currentTimeMillis() - maxAgeMs;
        for (String n : Disk.names(incoming())) {
            try {
                if (Files.getLastModifiedTime(incoming().resolve(n), LinkOption.NOFOLLOW_LINKS).toMillis() < old) Disk.delete(incoming().resolve(n));
            } catch (IOException ignored) {
                // (stays until next time)
            }
        }
    }

    // ----- reading a story back: put together beside the stories, then moved in whole

    /** Where a story is put together while it is read back. */
    public Path staged(String token, String folder) { return reading(token).resolve("new").resolve(folder); }

    /** A new file of the story being put together (folders on the way are made; none may be a shortcut). */
    public OutputStream newStaged(String token, String folder, String rel) throws IOException {
        Path p = staged(token, folder).resolve(rel);
        Disk.mkdirs(p.getParent());
        return Disk.create(p);
    }

    public void dropStaged(String token, String folder) { FileTrees.deleteTree(staged(token, folder)); }

    /** The first of base, base-2, base-3… that nothing in the stories folder is called. */
    public String freeFolder(String base) { return Disk.freePath(library.resolve(base), n -> library.resolve(base + "-" + n)).getFileName().toString(); }

    /** The story put together goes into the stories folder under this name, in one step. */
    public void moveIn(String token, String folder, String as) throws IOException { Disk.move(staged(token, folder), library.resolve(as)); }

    /** The story that is being replaced is moved aside (old/), in one step. */
    public void moveAside(String token, String folder) throws IOException {
        Disk.mkdirs(reading(token).resolve("old"));
        Disk.move(library.resolve(folder), reading(token).resolve("old").resolve(folder));
    }

    public void moveBack(String token, String folder) throws IOException { Disk.move(reading(token).resolve("old").resolve(folder), library.resolve(folder)); }

    /**
     * After a replace: the old story's backups and versions folders' items that the new story lacks are moved into it (so
     * its -before-restore copy and earlier backups stay listed), then what is left of the old story goes to the Trash
     * (or deleted-stories/ beside the stories, where there is no Trash). Never deleted outright.
     */
    public void settleOld(String token, String folder) throws IOException {
        Path old = reading(token).resolve("old").resolve(folder), now = library.resolve(folder);
        for (String kept : List.of("backups", "versions")) {
            if (!Links.isFolder(old.resolve(kept))) continue;
            Disk.mkdirs(now.resolve(kept));
            for (String n : Disk.names(old.resolve(kept))) if (!Files.exists(now.resolve(kept).resolve(n), LinkOption.NOFOLLOW_LINKS)) Disk.move(old.resolve(kept).resolve(n), now.resolve(kept).resolve(n));
        }
        if (!Files.exists(old, LinkOption.NOFOLLOW_LINKS) || Trash.take(old)) return;
        Path beside = library.resolve(Trash.KEPT);   // (no Trash on this computer: kept beside the stories, as a deleted story is)
        Disk.mkdirs(beside);
        Disk.move(old, Disk.freePath(beside.resolve(folder), n -> beside.resolve(folder + "-" + n)));
    }

    /** The reads still waiting in .reading-backup (a token each). */
    public List<String> readings() { return Disk.names(library.resolve(READING)); }

    /** The stories moved aside by one read. */
    public List<String> asides(String token) { return Disk.names(reading(token).resolve("old")); }

    /** A read's folder, and whatever half-made story is left in it, goes; then .reading-backup itself if empty. */
    public void dropReading(String token) {
        FileTrees.deleteTree(reading(token));
        if (Disk.names(library.resolve(READING)).isEmpty()) FileTrees.deleteTree(library.resolve(READING));
    }
}
