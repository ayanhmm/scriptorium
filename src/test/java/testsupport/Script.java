package testsupport;

import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * A group whose checks are a Python script of their own in src/test/checks (test_map: the test maps' tools are Python). The
 * script prints its checks as one line of JSON, {sentence: true or false}, at its end.
 */
public final class Script {
    private Script() {}

    /** Python here: SCRIPTORIUM_PY if set, else python on Windows and python3 elsewhere. */
    public static String python() {
        String p = System.getenv("SCRIPTORIUM_PY");
        return p != null && !p.isEmpty() ? p : Kit.ON_WINDOWS ? "python" : "python3";
    }

    public static Group of(String file) {
        return c -> {
            List<String> cmd = new ArrayList<>(List.of(python(), Kit.HOME.resolve("src/test/checks").resolve(file).toString()));
            Kit.Ran r = Kit.run(cmd, Kit.traced(new java.util.HashMap<>(Map.of("SCRIPTORIUM_CLASSES", Kit.CLASSES))), Kit.HOME, 600);
            String[] lines = r.out().strip().split("\n");
            Map<String, Object> found = Json.object(lines[lines.length - 1]);
            if (found == null) {
                String tail = r.out().length() > 400 ? r.out().substring(r.out().length() - 400) : r.out();
                c.check(file + " ran: " + tail, false);
                return;
            }
            for (Map.Entry<String, Object> e : found.entrySet()) c.check(e.getKey(), Boolean.TRUE.equals(e.getValue()));
        };
    }
}
