package scriptorium.addon.pictures;

import scriptorium.store.Disk;
import scriptorium.store.Links;

import java.io.IOException;
import java.nio.file.Path;

/** A story's images/ folder. */
final class PictureDao {
    /** A picture's bytes, or null. Never through a shortcut (review 2026-12-09 #4). */
    byte[] read(Path story, String name) throws IOException {
        Path images = story.resolve("images");
        if (Links.isShortcut(images)) return null;
        Path f = images.resolve(name);
        return Disk.isFile(f) ? Disk.allBytes(f) : null;
    }

    /** Adds a picture under a name nothing is using. */
    void add(Path story, String name, byte[] bytes) throws IOException {
        Path images = story.resolve("images");
        Disk.mkdirs(images);
        Disk.writeNew(images.resolve(name), bytes);
    }
}
