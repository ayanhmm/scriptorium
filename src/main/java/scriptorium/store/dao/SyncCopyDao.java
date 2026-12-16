package scriptorium.store.dao;

import scriptorium.store.Disk;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.List;

/** The copies a syncing service leaves next to a story's files, and the files they are copies of. Paths are inside the story. */
public final class SyncCopyDao {
    /** The names in one of the story's folders ("" for the story folder itself). */
    public List<String> names(Path story, String folder) { return Disk.names(folder.isEmpty() ? story : story.resolve(folder)); }

    public boolean isFile(Path story, String rel) { return Disk.isFile(story.resolve(rel)); }

    public byte[] read(Path story, String rel) { return Disk.readBytes(story.resolve(rel)); }

    public void delete(Path story, String rel) throws IOException { Files.deleteIfExists(story.resolve(rel)); }

    public boolean exists(Path story, String rel) { return Files.exists(story.resolve(rel), LinkOption.NOFOLLOW_LINKS); }
}
