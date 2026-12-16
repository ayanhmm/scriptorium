package testsupport;

import java.util.ArrayList;
import java.util.List;

/** The checks one group makes: each is a sentence that is true or not. */
public final class Checks {
    private final List<String> failed = new ArrayList<>();
    private int count;

    public void check(String what, boolean ok) { check(what, ok, ""); }

    public void check(String what, boolean ok, Object seen) {
        count++;
        if (!ok) failed.add(what + (String.valueOf(seen).isEmpty() ? "" : "  → " + seen));
    }

    int count() { return count; }

    List<String> failed() { return List.copyOf(failed); }
}
