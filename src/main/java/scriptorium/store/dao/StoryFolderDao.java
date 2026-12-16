package scriptorium.store.dao;

import scriptorium.store.Disk;
import scriptorium.store.FileTrees;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.List;
import java.util.Map;

/** The stories folder, and the story folders in it as wholes. */
public final class StoryFolderDao {
    private final Path root;

    public StoryFolderDao(Path root) { this.root = root; }

    public Path root() { return root; }

    public Path path(String folder) { return root.resolve(folder); }

    public List<String> names() { return Disk.names(root); }

    /** A real folder (not a shortcut: review 2026-12-09 #21) with a data.json in it. */
    public boolean holdsStory(String folder) {
        if (Files.isSymbolicLink(path(folder))) return false;
        return Disk.isFile(path(folder).resolve("data.json"));
    }

    /** The first of base, base-2, base-3… that nothing is using yet. */
    public String freeName(String base) { return Disk.freePath(path(base), n -> path(base + "-" + n)).getFileName().toString(); }

    public void make(String folder) throws IOException { Files.createDirectories(path(folder)); }

    /** A story's pictures and piece folders, copied into another story's folder. */
    public void copyParts(String from, String to, List<String> pieceFolders) throws IOException {
        if (Files.isDirectory(path(from).resolve("images"))) FileTrees.copyTree(path(from).resolve("images"), path(to).resolve("images"));
        for (String sub : pieceFolders) {
            Path source = path(from).resolve(sub);
            if (Files.isDirectory(source) && !Files.exists(path(to).resolve(sub))) FileTrees.copyTree(source, path(to).resolve(sub));
        }
    }

    public boolean moveToTrash(String folder) throws IOException {
        String home = System.getenv("HOME");
        Path trash = Path.of(home == null || home.isEmpty() ? System.getProperty("user.home") : home, ".Trash");
        if (!Files.isDirectory(trash)) return false;
        Path dest = Disk.freePath(trash.resolve(folder), n -> trash.resolve(folder + " " + n));
        try {
            Files.move(path(folder), dest, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            FileTrees.copyTree(path(folder), dest);   // (another disk: copied, then the story's folder goes)
            FileTrees.deleteTree(path(folder));
        }
        return true;
    }

    /** One story kept directly in the stories folder: the layout before there were several. */
    public boolean oldestStoryThere() { return Disk.isFile(root.resolve("data.json")); }

    public Map<String, Object> oldestStory() { return Disk.readObject(root.resolve("data.json")); }

    public void moveOldestInto(String folder) throws IOException {
        Files.createDirectories(path(folder));
        for (String name : List.of("data.json", "backups", "images")) {
            Path src = root.resolve(name);
            if (Files.exists(src, LinkOption.NOFOLLOW_LINKS)) Files.move(src, path(folder).resolve(name));
        }
    }
}
