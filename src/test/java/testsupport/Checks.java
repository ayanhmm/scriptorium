package testsupport;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The checks one group makes: each is a sentence that is true or not. A server group's checks are kept by their sentence
 * (new Checks(true)): the same sentence checked twice is one check, its last answer counting, as the server groups always were.
 */
public final class Checks {
    private final Map<String, String> byName;
    private final List<String> failed = new ArrayList<>();
    private int count;

    public Checks() { this(false); }

    public Checks(boolean keyedBySentence) { byName = keyedBySentence ? new LinkedHashMap<>() : null; }

    public void check(String what, boolean ok) { check(what, ok, ""); }

    public void check(String what, boolean ok, Object seen) {
        String detail = ok ? null : what + (String.valueOf(seen).isEmpty() ? "" : "  → " + seen);
        if (byName != null) {
            byName.remove(what);
            byName.put(what, detail);
            return;
        }
        count++;
        if (!ok) failed.add(detail);
    }

    /** The sentences checked so far, with whether each held (a keyed group only). */
    public Map<String, Boolean> results() {
        Map<String, Boolean> out = new LinkedHashMap<>();
        if (byName != null) byName.forEach((k, v) -> out.put(k, v == null));
        return out;
    }

    int count() { return byName != null ? byName.size() : count; }

    List<String> failed() {
        if (byName == null) return List.copyOf(failed);
        List<String> out = new ArrayList<>();
        for (String v : byName.values()) if (v != null) out.add(v);
        return out;
    }
}
