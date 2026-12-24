package scriptorium.store.dao;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;
import scriptorium.store.FileTrees;
import scriptorium.store.Links;
import scriptorium.util.Json;

/**
 * The folders a restore works in, beside the story's own files: .restoring (the chosen backup, copied in and checked),
 * .restoring-old (the story's files moved aside, with manifest.json saying which they were), .restoring-done (the same,
 * once the backup's files are all in place), and .restored, which says when the story was last restored. Nothing here
 * follows a shortcut.
 */
public final class RestoreDao {
    public static final String STAGE = ".restoring", OLD = ".restoring-old", DONE = ".restoring-done";
    private static final String MANIFEST = "manifest.json", MARK = ".restored";
    private final StorageRules rules;
    private final Path library;

    public RestoreDao(StorageRules rules, Path library) {
        this.rules = rules;
        this.library = library;
    }

    /** The names a story's own files can have: data.json and every piece folder, old layouts' too. */
    public List<String> storyItems() {
        List<String> out = new ArrayList<>(List.of("data.json"));
        TreeSet<String> dirs = new TreeSet<>(rules.pieceDirs);
        dirs.addAll(rules.oldPieceDirs);
        out.addAll(dirs);
        return out;
    }

    /** Is any of the temporary folders, or the mark, a shortcut? (A restore then never starts, and a repair never runs.) */
    public boolean tempIsLink(Path story) {
        for (String t : List.of(STAGE, OLD, DONE, MARK)) if (Links.isShortcut(story.resolve(t))) return true;
        return false;
    }

    /** One of the story's own JSON files as it is now (data.json, index/chapters.json…), or null. */
    public Map<String, Object> read(Path story, String rel) { return Disk.readObject(story.resolve(rel)); }

    /** data.json's text as it is, even when it can't be read as JSON (null when it isn't there). */
    public String dataText(Path story) { return Disk.readText(story.resolve("data.json")); }

    /** Is this temporary folder (STAGE, OLD or DONE) there? */
    public boolean has(Path story, String which) { return Files.exists(story.resolve(which), LinkOption.NOFOLLOW_LINKS); }

    /** The story folders in the stories folder that a restore left something in (a real folder each, never a shortcut). */
    public List<String> leftOver() {
        List<String> out = new ArrayList<>();
        for (String f : Disk.names(library)) {
            Path p = library.resolve(f);
            if (Links.isFolder(p) && (has(p, STAGE) || has(p, OLD) || has(p, DONE))) out.add(f);
        }
        return out;
    }

    // ----- the chosen backup, copied beside the story

    public void clearStage(Path story) { FileTrees.deleteTree(story.resolve(STAGE)); }

    /** A folder copy's own files (data.json and its piece folders, nothing else) copied into .restoring. */
    public void stageFolder(Path story, String backup) throws IOException {
        Path from = story.resolve("backups").resolve(backup), to = story.resolve(STAGE);
        Files.createDirectory(to);
        for (String item : storyItems()) {
            if (Files.exists(from.resolve(item), LinkOption.NOFOLLOW_LINKS)) FileTrees.copyTree(from.resolve(item), to.resolve(item));
        }
    }

    /** A whole-story backup, made ready as the data.json it becomes. */
    public void stageWhole(Path story, String text) throws IOException {
        Files.createDirectory(story.resolve(STAGE));
        Disk.writeNew(story.resolve(STAGE).resolve("data.json"), text.getBytes(StandardCharsets.UTF_8));
    }

    /** What was copied in gets the time now, so a page's time stamps never take a restored file for the one it read. */
    public void touchStage(Path story) throws IOException { touch(story.resolve(STAGE), java.nio.file.attribute.FileTime.fromMillis(System.currentTimeMillis())); }

    private static void touch(Path p, java.nio.file.attribute.FileTime now) throws IOException {
        if (Links.isShortcut(p)) return;
        if (Links.isFolder(p)) for (String n : Disk.names(p)) touch(p.resolve(n), now);
        else if (Disk.isFile(p)) Files.setLastModifiedTime(p, now);
    }

    public boolean stageHoldsLink(Path story) { return Links.anyIn(story.resolve(STAGE)); }

    public List<String> stageItems(Path story) { return Disk.names(story.resolve(STAGE)); }

    public Map<String, Object> stageData(Path story) { return Disk.readObject(story.resolve(STAGE).resolve("data.json")); }

    /** The story files in .restoring that can't be read as JSON objects. */
    public List<String> stageDamaged(Path story) {
        List<String> out = new ArrayList<>();
        Path stage = story.resolve(STAGE);
        for (String d : rules.pieceDirs) {
            for (String n : Disk.names(stage.resolve(d))) if (rules.isPiece(d + "/" + n) && Disk.readObject(stage.resolve(d).resolve(n)) == null) out.add(d + "/" + n);
        }
        return out;
    }

    // ----- the swap

    /** .restoring-old is made, and says which of the story's files are about to be moved into it (before any is). */
    public void startSwap(Path story, List<String> items) throws IOException {
        Path old = story.resolve(OLD);
        Files.createDirectory(old);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("v", 1);
        m.put("items", items);
        Disk.writeAtomic(old.resolve(MANIFEST), Json.file(m) + "\n");
    }

    /** The story's files as the manifest lists them (in .restoring-old, or with done in .restoring-done); null when it can't be read. */
    public List<String> manifest(Path story, boolean done) {
        Map<String, Object> m = Disk.readObject(story.resolve(done ? DONE : OLD).resolve(MANIFEST));
        List<Object> items = m == null ? null : Json.list(m.get("items"));
        if (items == null) return null;
        List<String> out = new ArrayList<>();
        for (Object o : items) if (o instanceof String && storyItems().contains(o)) out.add((String) o);
        return out;
    }

    /** Which of the story's own files are there now. */
    public List<String> present(Path story) {
        List<String> out = new ArrayList<>();
        for (String n : storyItems()) if (inStory(story, n)) out.add(n);
        return out;
    }

    public boolean inStory(Path story, String item) { return Files.exists(story.resolve(item), LinkOption.NOFOLLOW_LINKS); }

    public boolean isAside(Path story, String item) { return Files.exists(story.resolve(OLD).resolve(item), LinkOption.NOFOLLOW_LINKS); }

    public void moveOut(Path story, String item) throws IOException { Disk.move(story.resolve(item), story.resolve(OLD).resolve(item)); }

    public void moveIn(Path story, String item) throws IOException { Disk.move(story.resolve(STAGE).resolve(item), story.resolve(item)); }

    /** What came in from the backup is taken away again. */
    public void removeFromStory(Path story, String item) { FileTrees.deleteTree(story.resolve(item)); }

    public void putBack(Path story, String item) throws IOException { Disk.move(story.resolve(OLD).resolve(item), story.resolve(item)); }

    /** Every file is in place: .restoring-old becomes .restoring-done, in one step. */
    public void finishSwap(Path story) throws IOException { Disk.move(story.resolve(OLD), story.resolve(DONE)); }

    public void dropOld(Path story) { FileTrees.deleteTree(story.resolve(OLD)); }

    public void dropDone(Path story) { FileTrees.deleteTree(story.resolve(DONE)); }

    // ----- the files' bytes, for the versions

    /** data.json and the story files in the piece folders, now ({path: bytes}); with done, as they were before the restore. */
    public Map<String, byte[]> storyFileBytes(Path story, boolean done) {
        Path base = done ? story.resolve(DONE) : story;
        Map<String, byte[]> out = new LinkedHashMap<>();
        List<String> rels = new ArrayList<>(List.of("data.json"));
        for (String d : rules.pieceDirs) for (String n : Disk.names(base.resolve(d))) if (rules.isPiece(d + "/" + n)) rels.add(d + "/" + n);
        for (String rel : rels) {
            byte[] b = Disk.readBytes(base.resolve(rel));
            if (b != null) out.put(rel, b);
        }
        return out;
    }

    /** What a removed file's version holds. */
    public byte[] tomb() { return rules.removedMark.getBytes(StandardCharsets.UTF_8); }

    // ----- when the story was last restored

    /** The mark of the story's last restore ("" when it never was): a page opened before it may not save over what came back. */
    public String mark(Path story) {
        String t = Disk.readText(story.resolve(MARK));
        return t == null ? "" : t.strip();
    }

    public void writeMark(Path story, String mark) throws IOException { Disk.writeAtomic(story.resolve(MARK), mark + "\n"); }
}
