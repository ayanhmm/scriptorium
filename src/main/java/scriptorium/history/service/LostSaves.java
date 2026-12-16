package scriptorium.history.service;

import scriptorium.store.dao.VersionDao;
import scriptorium.util.Fingerprints;

import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * A save is never lost, even when two land at the same moment: a version no later one was built on, and that the version in
 * use doesn't come from, is a lost save, offered to merge back.
 */
final class LostSaves {
    private final VersionDao versions;
    private final VersionLog log;
    private final String tombFp;

    LostSaves(VersionDao versions, VersionLog log, String tombFp) {
        this.versions = versions;
        this.log = log;
        this.tombFp = tombFp;
    }

    /** [{path, name, base}], base being the kept version the lost save was built on. */
    List<Map<String, Object>> of(Path story, String rel, byte[] current) {
        List<VersionLog.Logged> entries = log.logged(story, rel);
        byte[] data = current != null ? current : versions.current(story, rel);
        List<Map<String, Object>> out = new ArrayList<>();
        if (entries.isEmpty() || data == null) return out;   // a removed file: its versions are history, not lost saves
        Map<String, List<VersionLog.Logged>> byFp = new TreeMap<>();   // (in a set order, as Python's dict keeps the order they were found: the page sorts them anyway)
        Set<String> hasChild = new HashSet<>();
        for (VersionLog.Logged e : entries) {
            byFp.computeIfAbsent(e.fp(), k -> new ArrayList<>()).add(e);
            hasChild.addAll(e.parents());
        }
        Set<String> seen = new HashSet<>();
        Deque<String> todo = new ArrayDeque<>();
        todo.add(Fingerprints.of(data));
        todo.addAll(log.parentsOf(data));
        while (!todo.isEmpty()) {
            String f = todo.pop();
            if (seen.add(f)) for (VersionLog.Logged e : byFp.getOrDefault(f, List.of())) todo.addAll(e.parents());
        }
        for (Map.Entry<String, List<VersionLog.Logged>> kv : byFp.entrySet()) {
            String fp = kv.getKey();
            if (seen.contains(fp) || hasChild.contains(fp) || fp.equals(tombFp)) continue;
            VersionLog.Logged e = newest(kv.getValue());
            String base = null;
            for (String q : e.parents()) {
                if (byFp.containsKey(q)) {
                    base = newest(byFp.get(q)).name();
                    break;
                }
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("path", rel);
            m.put("name", e.name());
            m.put("base", base);
            out.add(m);
        }
        return out;
    }

    private static VersionLog.Logged newest(List<VersionLog.Logged> es) {
        VersionLog.Logged best = null;
        for (VersionLog.Logged e : es) if (best == null || e.name().compareTo(best.name()) > 0) best = e;
        return best;
    }
}
