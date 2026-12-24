package scriptorium.store.dao;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;
import scriptorium.store.FileTrees;
import scriptorium.store.Links;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** A story's versions folder: versions/&lt;the file's path without .json&gt;/&lt;one file per kept version&gt;. */
public final class VersionDao {
    private final StorageRules rules;

    public VersionDao(StorageRules rules) { this.rules = rules; }

    private static Path dir(Path story, String rel) { return story.resolve("versions").resolve(rel.substring(0, rel.length() - 5)); }

    /** A file's earlier versions are read only if no folder on the way to them is a shortcut (review 2026-12-09 mac/web #23: one planted in versions/ was read and shown). */
    public boolean readable(Path story, String rel) {
        Path d = story.resolve("versions");
        if (Links.isShortcut(d)) return false;
        for (String part : rel.substring(0, rel.length() - 5).split("/")) {
            d = d.resolve(part);
            if (Links.isShortcut(d)) return false;
        }
        return true;
    }

    /** The file as it is in the story now, or null. */
    public byte[] current(Path story, String rel) { return Disk.readBytes(story.resolve(rel)); }

    public List<String> names(Path story, String rel) { return Disk.names(dir(story, rel)); }

    public Map<String, Object> readObject(Path story, String rel, String name) { return Disk.readObject(dir(story, rel).resolve(name)); }

    public String readText(Path story, String rel, String name) { return Disk.readText(dir(story, rel).resolve(name)); }

    /** Adds a version (one already there by that name stays), and keeps only the newest. */
    public void add(Path story, String rel, String name, byte[] data) throws IOException {
        Path vdir = dir(story, rel);
        Disk.mkdirs(vdir);
        if (!Files.exists(vdir.resolve(name), LinkOption.NOFOLLOW_LINKS)) Disk.writeAtomic(vdir.resolve(name), data);
        FileTrees.keepNewest(vdir, rules.versionsKept, x -> x.endsWith(".json"));
    }
}
