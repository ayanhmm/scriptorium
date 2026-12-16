package scriptorium.store.dao.app;

import scriptorium.store.Disk;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/** The website's files in static/. */
public final class SiteFilesDao {
    private final Path dir;

    public SiteFilesDao(Path staticDir) { this.dir = staticDir; }

    public String read(String name) throws IOException { return Files.readString(dir.resolve(name), StandardCharsets.UTF_8); }

    /** A picture or clip of the front page, or null. */
    public byte[] asset(String folder, String name) throws IOException {
        Path f = dir.resolve(folder).resolve(name);
        return Disk.isFile(f) ? Disk.allBytes(f) : null;
    }
}
