package scriptorium.store.dao;

import scriptorium.store.Disk;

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

    public void delete(Path story, String rel) throws IOException { Files.deleteIfExists(story.resolve(rel)); }

    public boolean exists(Path story, String rel) { return Files.exists(story.resolve(rel), LinkOption.NOFOLLOW_LINKS); }
}
