package scriptorium.addon.maps;

import scriptorium.store.Disk;
import scriptorium.store.Links;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/** The add-on's user-map-symbols/ folder. */
final class SymbolPackDao {
    private static final long MAX_PACK = 4_000_000;   // one pack's size, in bytes

    private final Path dir;

    SymbolPackDao(Path addOn) { this.dir = addOn == null ? null : addOn.resolve("user-map-symbols"); }

    /** The files in the folder (hidden ones aside); none when the folder is a shortcut. */
    List<String> names() {
        if (dir == null || Links.isShortcut(dir)) return List.of();
        return Disk.names(dir).stream().filter(n -> !n.startsWith(".")).toList();
    }

    /** A pack's text, or null when it is not a .json file, is a shortcut, is too large or is not text. */
    String read(String name) throws IOException {
        Path f = dir.resolve(name);
        if (!name.endsWith(".json") || !Disk.isFile(f) || Files.size(f) > MAX_PACK) return null;   // (Disk.isFile never follows a shortcut)
        return Disk.readText(f);
    }
}
