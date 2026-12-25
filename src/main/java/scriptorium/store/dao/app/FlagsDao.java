package scriptorium.store.dao.app;

import scriptorium.store.Disk;
import scriptorium.util.Json;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The feature flags' two files: the app's own (what is allowed) and the person's switches. Theirs is in the stories
 * folder under .settings/, a name that is never taken for a story.
 */
public final class FlagsDao {
    private final Path allowed, own;

    public FlagsDao(Path configs, Path library) {
        this.allowed = configs.resolve("features").resolve("feature-flags.json");
        this.own = library.resolve(".settings").resolve("feature-flags.json");
    }

    /** The app's file, or null when it can't be read (then everything is allowed). */
    public Map<String, Object> allowed() { return Disk.readObject(allowed); }

    /** The add-ons the person turned off. */
    public Set<String> turnedOff() {
        Map<String, Object> m = Disk.readObject(own);
        List<Object> l = m == null ? null : Json.list(m.get("off"));
        Set<String> out = new LinkedHashSet<>();
        if (l != null) for (Object o : l) if (o instanceof String s) out.add(s);
        return out;
    }

    public void keep(Collection<String> off) throws IOException {
        Disk.mkdirs(own.getParent());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("about", "Parts turned off in Site Settings > Feature flags");
        m.put("off", List.copyOf(off));
        Disk.writeAtomic(own, Json.write(m) + "\n");
    }
}
