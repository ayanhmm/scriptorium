package testsupport;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static testsupport.Py.asList;
import static testsupport.Py.asMap;
import static testsupport.Py.truthy;
import static testsupport.StoryFixtures.diskStamp;
import static testsupport.StoryFixtures.split4;
import static testsupport.StoryFixtures.with;

/** The parts of a save message (save4 in storyfixtures.py); text() makes it. */
public final class Save {
    private final Path folder;
    private final Map<String, Object> d;
    public boolean fresh, migrate;
    public Collection<String> only;
    public List<String> removed = List.of();
    public Object backup;
    public Map<String, Object> bases;
    public String by = "Tester";

Save(Path folder, Map<String, Object> d) {
        this.folder = folder;
        this.d = d;
    }

    public Save fresh(boolean v) { fresh = v; return this; }
    public Save migrate(boolean v) { migrate = v; return this; }
    public Save only(String... v) { only = List.of(v); return this; }
    public Save only(Collection<String> v) { only = v; return this; }
    public Save removed(String... v) { removed = List.of(v); return this; }
    public Save backup(Object v) { backup = v; return this; }
    public Save bases(Map<String, Object> v) { bases = v; return this; }
    public Save by(String v) { by = v; return this; }

    /** The changed files (all, or those in only), the removed ones, and the stamps they were read with (by default what is on disk now). */
    public String text() {
        Map<String, Object> files = new LinkedHashMap<>();
        for (Map.Entry<String, Object> e : split4(d).entrySet()) {
            if (only == null || only.contains(e.getKey())) files.put(e.getKey(), PyJson.dumps(with(with(asMap(e.getValue()), "_by", by), "_at", "2026-11-22T10:00:00")));
        }
        Map<String, Object> b = bases;
        if (b == null) {
            b = new LinkedHashMap<>();
            for (String rel : files.keySet()) b.put(rel, diskStamp(folder, rel));
            for (String rel : removed) b.put(rel, diskStamp(folder, rel));
        }
        Map<String, Object> card = Py.map("title", Py.get(d.get("meta"), "title", ""), "chapters", (long) asList(truthy(d.get("moments")) ? d.get("moments") : null).size());
        return PyJson.dumps(Py.map("files", files, "removed", new ArrayList<>(removed), "bases", b, "backup", backup, "fresh", fresh, "migrate", migrate, "writer", by, "card", card));
    }

    @Override public String toString() { return text(); }
}
