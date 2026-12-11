package scriptorium.store.dao;

import scriptorium.store.Disk;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Map;

/** A story's card.json. */
public final class CardDao {
    public Map<String, Object> read(Path story) { return Disk.readObject(story.resolve("card.json")); }

    public void write(Path story, String text) throws IOException { Disk.writeAtomic(story.resolve("card.json"), text); }
}
