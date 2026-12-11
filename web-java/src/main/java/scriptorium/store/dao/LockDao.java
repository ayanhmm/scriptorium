package scriptorium.store.dao;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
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
        try (OutputStream o = Files.newOutputStream(lock(story), StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE, LinkOption.NOFOLLOW_LINKS)) {
            o.write(text.getBytes(StandardCharsets.UTF_8));
        }
    }

    public void write(Path story, String text) throws IOException { Disk.writeAtomic(lock(story), text); }

    public long modified(Path story) throws IOException { return Files.getLastModifiedTime(lock(story)).toMillis(); }

    /** Moves the lock to a name of its own beside it, and answers where. */
    public Path moveAside(Path story, String ending) throws IOException {
        Path aside = lock(story).resolveSibling(rules.lockFile + ending);
        Files.move(lock(story), aside, StandardCopyOption.ATOMIC_MOVE);
        return aside;
    }

    public void putBack(Path story, Path aside) throws IOException { Files.move(aside, lock(story), StandardCopyOption.ATOMIC_MOVE); }

    public void remove(Path file) throws IOException { Files.deleteIfExists(file); }

    public void delete(Path story) throws IOException { Files.deleteIfExists(lock(story)); }
}
