package scriptorium.store.dao;

import scriptorium.store.Disk;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** The piece folders of the older layouts (details/, bodies/, snaps/). */
public final class OldLayoutDao {
    /** The files of one of those folders that say which entry they belong to ("key"). */
    public List<Map<String, Object>> pieces(Path story, String folder) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String n : Disk.names(story.resolve(folder))) {
            if (!n.endsWith(".json") || n.startsWith(".")) continue;
            Map<String, Object> j = Disk.readObject(story.resolve(folder).resolve(n));
            if (j != null && j.get("key") instanceof String) out.add(j);
        }
        return out;
    }
}
