package scriptorium.store.dao;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.nio.file.Path;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;
import scriptorium.store.Links;

/**
 * A story's backups folder as Restore reads it: each backup's name, whether it is a folder copy (data-&lt;time&gt;…/) or one
 * whole-story file (data-&lt;time&gt;….json), whether it is or holds a shortcut, and its files. Nothing here writes.
 */
public final class BackupReadDao {
    private final StorageRules rules;

    public BackupReadDao(StorageRules rules) { this.rules = rules; }

    /** The piece folders of a story kept in pieces (index, chart, entries, bodies, snaps). */
    public List<String> pieceDirs() { return rules.pieceDirs; }

    private static Path dir(Path story) { return story.resolve("backups"); }

    /** The names in the backups folder that start with data- (none when the folder is missing or is itself a shortcut). */
    public List<String> names(Path story) {
        List<String> out = new ArrayList<>();
        for (String n : Disk.names(dir(story))) if (n.startsWith("data-")) out.add(n);
        return out;
    }

    /** Is the backups folder itself a shortcut? */
    public boolean folderIsLink(Path story) { return Links.isShortcut(dir(story)); }

    /** Is this backup a real folder (a copy of a story kept in pieces)? */
    public boolean isFolderCopy(Path story, String name) { return Links.isFolder(dir(story).resolve(name)); }

    /** Is this backup a plain file (not a shortcut)? */
    public boolean isFile(Path story, String name) { return Disk.isFile(dir(story).resolve(name)); }

    /** Is this backup a shortcut, or does anything inside it lead elsewhere? */
    public boolean holdsLink(Path story, String name) { return Links.anyIn(dir(story).resolve(name)); }

    /** Does anything in the backups folder, at any depth, lead elsewhere (the folder itself too)? */
    public boolean anyLink(Path story) { return Links.anyIn(dir(story)); }

    /** A whole-story backup's bytes, or null. */
    public byte[] wholeBytes(Path story, String name) { return Disk.readBytes(dir(story).resolve(name)); }

    /** One JSON file of a folder copy (data.json, index/chapters.json…), or null when it is missing or damaged. */
    public Map<String, Object> json(Path story, String name, String rel) { return Disk.readObject(dir(story).resolve(name).resolve(rel)); }

    /** Is this file of a folder copy there, as a plain file? */
    public boolean hasFile(Path story, String name, String rel) { return Disk.isFile(dir(story).resolve(name).resolve(rel)); }

    /** The story files in one piece folder of a folder copy, as paths inside the story ("entries/char--Mira.json"). */
    public List<String> pieces(Path story, String name, String pieceDir) {
        List<String> out = new ArrayList<>();
        for (String n : Disk.names(dir(story).resolve(name).resolve(pieceDir))) if (rules.isPiece(pieceDir + "/" + n)) out.add(pieceDir + "/" + n);
        return out;
    }
}
