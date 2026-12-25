package scriptorium.store.dao;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;
import scriptorium.store.FileTrees;
import scriptorium.store.Links;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** What is inside one story's folder: data.json and the folders beside it. */
public final class StoryDao {
    private static final List<String> TEXTS = List.of("bodies", "snaps");

    private final StorageRules rules;

    public StoryDao(StorageRules rules) { this.rules = rules; }

    private static Path data(Path story) { return story.resolve("data.json"); }

    /** data.json as an object, or null. */
    public Map<String, Object> read(Path story) { return Disk.readObject(data(story)); }

    public byte[] bytes(Path story) { return Disk.readBytes(data(story)); }

    public long modified(Path story) throws IOException { return Files.getLastModifiedTime(data(story)).toMillis(); }

    public void write(Path story, String text) throws IOException { Disk.writeAtomic(data(story), text); }

    /** data.json of a story that has none yet. */
    public void writeNew(Path story, String text) throws IOException { Disk.writeNew(data(story), text.getBytes(StandardCharsets.UTF_8)); }

    /** The chapters of a story kept in pieces. */
    public Map<String, Object> chapterIndex(Path story) { return Disk.readObject(story.resolve("index").resolve("chapters.json")); }

    public boolean isFolder(Path story, String name) { return Links.isFolder(story.resolve(name)); }

    public String stamp(Path story, String rel) { return Disk.stamp(story.resolve(rel)); }

    /** data.json and the JSON files in the piece folders, as {path: text}. A syncing service's "x 2.json" is not a story file; unreadable files are skipped. */
    public Map<String, String> allPieces(Path story) { return pieces(story, rules.pieceDirs); }

    /** The same without the texts and snapshots (bodies/ and snaps/). */
    public Map<String, String> descriptions(Path story) { return pieces(story, rules.pieceDirs.stream().filter(d -> !TEXTS.contains(d)).toList()); }

    /** One of the story's files, by its path inside it; null when it isn't there, or a folder on the way is a shortcut. */
    public String piece(Path story, String rel) {
        Path p = story.resolve(rel);
        return !rules.isPiece(rel) || Links.isShortcut(p.getParent()) ? null : Disk.readText(p);
    }

    private Map<String, String> pieces(Path story, List<String> folders) {
        Map<String, String> out = new LinkedHashMap<>();
        List<String> rels = new ArrayList<>(List.of("data.json"));
        for (String d : folders) for (String n : Disk.names(story.resolve(d))) if (rules.piecePath.matcher(d + "/" + n).matches()) rels.add(d + "/" + n);
        for (String rel : rels) {
            String t = Disk.readText(story.resolve(rel));
            if (t != null) out.put(rel, t);
        }
        return out;
    }

    /** Shortcuts among the story's own files and folders, as paths inside it. */
    public List<String> links(Path story) { return StoryLinks.in(story, rules); }

    public void clearOldPieces(Path story) {
        for (String sub : rules.oldPieceDirs) FileTrees.deleteTree(story.resolve(sub));
    }

    /** Older versions kept an automatic read-only copy of the page in each story folder; it is gone, and a stale one would only mislead. */
    public void dropOldCopies(Path folder) {
        for (String old : List.of("story.html", "timeline.html")) {
            try {
                Disk.delete(folder.resolve(old));
            } catch (IOException ignored) {
                // (stays)
            }
        }
    }
}
