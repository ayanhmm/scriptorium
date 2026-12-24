package scriptorium.store.dao;

import scriptorium.store.Disk;
import scriptorium.store.Links;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;

/** One file of a story, by its path inside the story. */
public final class PieceDao {
    public String stamp(Path story, String rel) { return Disk.stamp(story.resolve(rel)); }

    public byte[] read(Path story, String rel) { return Disk.readBytes(story.resolve(rel)); }

    public void makeFolderFor(Path story, String rel) throws IOException { Disk.mkdirs(story.resolve(rel).getParent()); }

    public void write(Path story, String rel, byte[] data) throws IOException { Disk.writeAtomic(story.resolve(rel), data); }

    public void delete(Path story, String rel) throws IOException { Disk.delete(story.resolve(rel)); }

    /** A folder on the way to the file (entries/, bodies/, index/ …) is a shortcut: the file may be anywhere (the file itself is never followed). */
    public boolean behindShortcut(Path story, String rel) {
        for (Path d = story.resolve(rel).getParent(); d != null && !d.equals(story) && d.startsWith(story); d = d.getParent()) if (Links.isShortcut(d)) return true;
        return false;
    }

    public boolean exists(Path story, String rel) { return Files.exists(story.resolve(rel), LinkOption.NOFOLLOW_LINKS); }
}
