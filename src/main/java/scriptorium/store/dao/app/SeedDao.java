package scriptorium.store.dao.app;

import scriptorium.store.Disk;

import java.nio.file.Path;

/** The example story that comes with the app. */
public final class SeedDao {
    private final Path file;

    public SeedDao(Path file) { this.file = file; }

    /** Its text, or null when it isn't there. */
    public String demoStory() { return Disk.readText(file); }
}
