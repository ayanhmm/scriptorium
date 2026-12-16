package testsupport;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Runs the named groups (all of them when none is named) and says how many checks passed; the exit code is 1 when any failed. */
public final class Runner {
    private Runner() {}

    public static void run(LinkedHashMap<String, Group> groups, List<String> wanted) {
        for (String w : wanted) {
            if (!groups.containsKey(w)) {
                System.out.println("No such group: " + w + " (there are: " + String.join(", ", groups.keySet()) + ")");
                System.exit(2);
            }
        }
        int count = 0, bad = 0;
        for (Map.Entry<String, Group> g : groups.entrySet()) {
            if (!wanted.isEmpty() && !wanted.contains(g.getKey())) continue;
            Checks c = new Checks();
            try {
                g.getValue().run(c);
            } catch (Exception | AssertionError e) {
                c.check("the group ran to the end", false, e);
            }
            count += c.count();
            bad += c.failed().size();
            System.out.println((c.failed().isEmpty() ? "PASS " : "FAIL ") + g.getKey() + "  (" + c.count() + " checks)");
            for (String f : c.failed()) System.out.println("     ✗ " + f);
        }
        System.out.println("\n" + (count - bad) + " of " + count + " checks passed");
        if (bad > 0) System.exit(1);
    }
}
