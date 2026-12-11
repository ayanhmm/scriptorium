package scriptorium.store.dao.app;

import scriptorium.store.Disk;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;

/** The app's own files in static/ that make up its pages. */
public final class StaticFilesDao {
    private final Path dir;

    public StaticFilesDao(Path staticDir) { this.dir = staticDir; }

    public String read(String name) throws IOException { return Files.readString(dir.resolve(name), StandardCharsets.UTF_8); }

    /** A file of static/page/, by its path inside it. */
    public String page(String rel) throws IOException { return Files.readString(pageDir().resolve(rel), StandardCharsets.UTF_8); }

    public boolean isPagePart(String rel) {
        Path f = pageDir().resolve(rel).normalize();
        return f.startsWith(pageDir()) && Files.isRegularFile(f);
    }

    /** The .css or .js files anywhere under page/css/ or page/js/, as page.html names them. */
    public List<String> pageParts(String kind) throws IOException {
        try (Stream<Path> all = Files.walk(pageDir().resolve(kind))) {
            return all.filter(p -> p.getFileName().toString().endsWith("." + kind)).map(p -> pageDir().relativize(p).toString()).sorted().toList();
        }
    }

    /** One of static/icons/, or null. */
    public byte[] icon(String name) {
        Path f = dir.resolve("icons").resolve(name);
        if (!Files.isRegularFile(f)) return null;
        try {
            return Disk.allBytes(f);
        } catch (IOException e) {
            throw new java.io.UncheckedIOException(e);
        }
    }

    private Path pageDir() { return dir.resolve("page"); }
}
