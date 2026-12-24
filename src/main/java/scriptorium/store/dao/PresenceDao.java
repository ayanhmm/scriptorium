package scriptorium.store.dao;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;
import scriptorium.store.Links;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** A story's presence folder: one small file per open window. */
public final class PresenceDao {
    private final StorageRules rules;

    public PresenceDao(StorageRules rules) { this.rules = rules; }

    private Path dir(Path story) { return story.resolve(rules.presenceFolder); }

    public boolean folderIsShortcut(Path story) { return Links.isShortcut(dir(story)); }

    public List<String> names(Path story) { return Disk.names(dir(story)); }

    public boolean isShortcut(Path story, String name) { return Links.isShortcut(dir(story).resolve(name)); }

    public long modified(Path story, String name) throws IOException { return Files.getLastModifiedTime(dir(story).resolve(name)).toMillis(); }

    public Map<String, Object> read(Path story, String name) { return Disk.readObject(dir(story).resolve(name)); }

    public void write(Path story, String name, String text) throws IOException {
        Disk.mkdirs(dir(story));
        Disk.writeAtomic(dir(story).resolve(name), text);
    }

    public void delete(Path story, String name) throws IOException { Disk.delete(dir(story).resolve(name)); }
}
