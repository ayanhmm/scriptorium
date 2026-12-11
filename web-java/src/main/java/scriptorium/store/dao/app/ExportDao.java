package scriptorium.store.dao.app;

import scriptorium.store.Disk;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** The folder viewable copies are written to. */
public final class ExportDao {
    private final Path dir;

    /** Makes the folder, if there is none. */
    public ExportDao(String folder) throws IOException {
        this.dir = Path.of(folder).toAbsolutePath();
        Files.createDirectories(dir);
    }

    /** Writes the file and answers where it is. */
    public Path write(String name, String text) throws IOException {
        Path out = dir.resolve(name);
        Disk.writeAtomic(out, text);
        return out;
    }
}
