package scriptorium.store.dao;

import scriptorium.store.Disk;
import scriptorium.store.FileTrees;
import scriptorium.store.Links;
import scriptorium.store.Trash;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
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
        if (Links.isShortcut(path(folder))) return false;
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

    /** To the Trash (on Windows the Recycle Bin, or deleted-stories/ beside the stories). */
    public boolean moveToTrash(String folder) throws IOException { return Trash.take(path(folder)); }

    /** One story kept directly in the stories folder: the layout before there were several. */
    public boolean oldestStoryThere() { return Disk.isFile(root.resolve("data.json")); }

    public Map<String, Object> oldestStory() { return Disk.readObject(root.resolve("data.json")); }

    public void moveOldestInto(String folder) throws IOException {
        Files.createDirectories(path(folder));
        for (String name : List.of("data.json", "backups", "images")) {
            Path src = root.resolve(name);
            if (Files.exists(src, LinkOption.NOFOLLOW_LINKS)) Disk.move(src, path(folder).resolve(name));
        }
    }
}
