package scriptorium.store.dao;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.Map;

/** A story's lock file. */
public final class LockDao {
    private final StorageRules rules;

    public LockDao(StorageRules rules) { this.rules = rules; }

    private Path lock(Path story) { return story.resolve(rules.lockFile); }

    public boolean exists(Path story) { return Files.exists(lock(story), LinkOption.NOFOLLOW_LINKS); }

    public Map<String, Object> read(Path story) { return Disk.readObject(lock(story)); }

    public Map<String, Object> readAt(Path file) { return Disk.readObject(file); }

    /** Makes the lock only if it isn't there (a FileAlreadyExistsException says it is). */
    public void create(Path story, String text) throws IOException {
        Disk.writeNew(lock(story), text.getBytes(StandardCharsets.UTF_8));
    }

    public void write(Path story, String text) throws IOException { Disk.writeAtomic(lock(story), text); }

    public long modified(Path story) throws IOException { return Files.getLastModifiedTime(lock(story)).toMillis(); }

    /** Moves the lock to a name of its own beside it, and answers where. */
    public Path moveAside(Path story, String ending) throws IOException {
        Path aside = lock(story).resolveSibling(rules.lockFile + ending);
        Disk.move(lock(story), aside);
        return aside;
    }

    public void putBack(Path story, Path aside) throws IOException { Disk.move(aside, lock(story)); }

    public void remove(Path file) throws IOException { Disk.delete(file); }

    public void delete(Path story) throws IOException { Disk.delete(lock(story)); }
}
