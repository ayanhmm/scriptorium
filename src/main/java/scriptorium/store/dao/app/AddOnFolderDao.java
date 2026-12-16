package scriptorium.store.dao.app;

import scriptorium.store.Disk;

import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** The add-ons folder: each add-on's manifest and page parts. */
public final class AddOnFolderDao {
    private final Path dir;

    public AddOnFolderDao(Path dir) { this.dir = dir; }

    /** The folders directly in it that have an addon.json (only those count). */
    public List<String> withManifest() {
        return Disk.names(dir).stream().filter(n -> Files.isDirectory(folder(n), LinkOption.NOFOLLOW_LINKS) && Disk.isFile(folder(n).resolve("addon.json"))).toList();
    }

    public Path folder(String name) { return dir.resolve(name); }

    public Map<String, Object> manifest(String name) { return Disk.readObject(folder(name).resolve("addon.json")); }

    public boolean isPart(String name, String part) { return Disk.isFile(folder(name).resolve(part)); }

    public String part(String name, String part) { return Disk.readText(folder(name).resolve(part)); }
}
