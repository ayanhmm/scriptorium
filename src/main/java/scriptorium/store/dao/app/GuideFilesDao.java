package scriptorium.store.dao.app;

import scriptorium.store.Disk;
import scriptorium.store.Links;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * The user's guide, docs/guide/: its parts (*.md, directly in the folder) and their pictures (pictures/). Only plain files
 * that really are in there are read: a shortcut (symbolic link, junction), anything in a shortcut, or a name that steps out
 * of the folder is never read. The names are checked again by the guide's service.
 */
public final class GuideFilesDao {
    private static final long MAX = 2_000_000;   // (a part or a picture larger than this is not the guide's)
    private final Path dir;

    public GuideFilesDao(Path guideDir) { this.dir = guideDir.toAbsolutePath().normalize(); }

    /** The names of the .md files in the folder, in the order of their names. */
    public List<String> mdNames() {
        List<String> out = new ArrayList<>();
        if (!Links.isFolder(dir)) return out;
        for (String n : Disk.names(dir)) if (n.endsWith(".md") && plain(dir, n) != null) out.add(n);
        out.sort(null);
        return out;
    }

    /** A part's text, or null when there is no such plain file in the folder. */
    public String text(String name) throws IOException {
        Path f = plain(dir, name);
        return f == null ? null : new String(Disk.allBytes(f), StandardCharsets.UTF_8);
    }

    /** A picture in pictures/, or null. */
    public byte[] picture(String name) throws IOException {
        Path pics = plain(dir, "pictures", true);
        Path f = pics == null ? null : plain(pics, name);
        return f == null ? null : Disk.allBytes(f);
    }

    private Path plain(Path in, String name) { return plain(in, name, false); }

    /** in/name when it is a plain file (or folder) right inside in, no shortcut, and really there; else null. */
    private Path plain(Path in, String name, boolean folder) {
        if (name == null || name.isEmpty() || name.contains("/") || name.contains("\\") || name.equals(".") || name.equals("..")) return null;
        if (!Links.isFolder(dir) || !Links.isFolder(in)) return null;
        Path f = in.resolve(name).normalize();
        if (!in.equals(f.getParent()) || Links.isShortcut(f)) return null;
        try {
            if (!f.toRealPath().startsWith(dir.toRealPath())) return null;   // (whatever the way there, it must end inside the guide's folder)
            if (folder) return Links.isFolder(f) ? f : null;
            return Disk.isFile(f) && Files.size(f) <= MAX ? f : null;
        } catch (IOException e) {
            return null;
        }
    }
}
