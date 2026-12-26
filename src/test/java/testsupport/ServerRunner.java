package testsupport;

import scriptorium.util.Json;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

/**
 * Runs the server's groups (ServerTests): which ones a change selects, what a pass records, what GitHub's runs keep.
 *
 *   names …            only those groups
 *   --changed          only the groups of the files changed since the checks last passed here (everything once in a while:
 *                      after 10 such runs, or 7 days)
 *   --list             the groups
 *   --files a b …      the groups test-map.json gives these files (groups named before --files run too; --list only says which)
 *   --trace DIR        each group's servers write their class-load log to DIR/&lt;group&gt;/ (make_map.py's trace)
 */
public final class ServerRunner {
    private ServerRunner() {}

    public static Path lastPass = Kit.HOME.resolve("src/test/checks/.last-pass.json");
    public static Path lastFull = Kit.HOME.resolve("src/test/checks/.last-full.json");
    static final int FULL_EVERY_RUNS = 10, FULL_EVERY_DAYS = 7;   // the owner: mostly only the checks of what changed, everything once in a while

    /** What --changed would run for the files as they are now: (changed files, groups, everything?). */
    public record Pick(List<String> changed, Set<String> groups, boolean full) {}

    public static Pick changedGroups(Map<String, Object> now, Set<String> all) {
        Object last = Kit.load(lastPass, null);
        if (!(last instanceof Map<?, ?> was)) return new Pick(new ArrayList<>(new TreeSet<>(now.keySet())), new LinkedHashSet<>(all), true);
        Set<String> names = new TreeSet<>(now.keySet());
        for (Object k : was.keySet()) names.add(String.valueOf(k));
        List<String> changed = new ArrayList<>();
        for (String p : names) if (!String.valueOf(now.get(p)).equals(String.valueOf(was.get(p)))) changed.add(p);
        Pick g = groupsFor(changed, all);
        return new Pick(changed, g.groups(), g.full());
    }

    /** The groups test-map.json gives these changed files. A file the map does not know runs everything. */
    public static Pick groupsFor(List<String> changed, Set<String> all) {
        Map<String, Object> tm = Py.asMap(Py.asMap(Kit.load(Kit.HOME.resolve("src/test/checks/test-map.json"), Map.of())).get("files"));
        Set<String> groups = new LinkedHashSet<>();
        boolean full = false;
        for (String p : changed) {
            List<Object> hit = Kit.mapEntry(p, tm);
            if (hit == null) {
                full = true;
            } else if (hit.contains("@all")) {
                full = true;
            } else {
                for (Object g : hit) groups.add(String.valueOf(g));
            }
        }
        Set<String> out = new LinkedHashSet<>();
        for (String g : all) if (full || groups.contains(g)) out.add(g);
        return new Pick(changed, out, full);
    }

    public static void main(LinkedHashMap<String, Group> groups, List<String> argv) throws IOException {
        System.exit(run(groups, argv));
    }

    static int run(LinkedHashMap<String, Group> groups, List<String> argv) throws IOException {
        List<String> argList = new ArrayList<>(argv);
        String trace = null;
        int t = argList.indexOf("--trace");
        if (t >= 0 && t + 1 < argList.size()) {
            trace = argList.get(t + 1);
            argList.remove(t + 1);
            argList.remove(t);
        }
        int cut = argList.indexOf("--files");
        List<String> given = cut < 0 ? null : argList.subList(cut + 1, argList.size()).stream().filter(a -> !a.startsWith("--")).toList();
        List<String> args = new ArrayList<>();
        for (String a : (cut < 0 ? argList : argList.subList(0, cut))) if (!a.startsWith("--")) args.add(a);
        boolean list = argList.contains("--list"), changedOnly = argList.contains("--changed");
        if (given != null) {
            Pick p = groupsFor(given, groups.keySet());
            Set<String> wanted = new LinkedHashSet<>(p.groups());
            for (String a : args) if (groups.containsKey(a)) wanted.add(a);
            System.out.println("Files (" + given.size() + "): " + String.join(", ", given.subList(0, Math.min(12, given.size()))) + (given.size() > 12 ? " …" : ""));
            List<String> names = new ArrayList<>();
            for (String g : groups.keySet()) if (wanted.contains(g)) names.add(g);
            System.out.println("Server checks: " + (p.full() ? "everything (a shared file, or one test-map.json does not know)" : names.isEmpty() ? "none for these files" : String.join(", ", names)));
            if (list) return 0;
            if (names.isEmpty()) {
                writeRecord(List.of());
                return 0;
            }
            args = names;
        } else if (list) {
            System.out.println(String.join("\n", groups.keySet()));
            return 0;
        }
        Sweep.old();
        Map<String, Object> tested = Kit.fingerprints();   // the files as they are tested: what a pass records (a file changed during the run is not counted as passed)
        boolean full = args.isEmpty() && given == null;
        List<String> changed = new ArrayList<>();
        if (changedOnly) {
            Pick p = changedGroups(tested, groups.keySet());
            changed = p.changed();
            full = p.full();
            Set<String> wanted = p.groups();
            Map<String, Object> lf = Py.asMap(Kit.load(lastFull, Map.of()));
            double at = ((Number) lf.getOrDefault("at", 0L)).doubleValue();
            boolean due = ((Number) lf.getOrDefault("runs", 0L)).longValue() >= FULL_EVERY_RUNS || System.currentTimeMillis() / 1000.0 - at > FULL_EVERY_DAYS * 86400;
            if (changed.isEmpty() && !due) {
                System.out.println("Nothing changed since the checks last passed: nothing to run.");
                return 0;
            }
            if (due && !full) {
                full = true;
                wanted = new LinkedHashSet<>(groups.keySet());
                System.out.println("Time for a full run (everything runs once in a while: after " + FULL_EVERY_RUNS + " changed-only runs, or " + FULL_EVERY_DAYS + " days).");
            }
            System.out.println("Changed since the checks last passed (" + changed.size() + "): " + String.join(", ", changed.subList(0, Math.min(12, changed.size()))) + (changed.size() > 12 ? " …" : ""));
            System.out.println("Running: " + (full ? "everything" : String.join(", ", new TreeSet<>(wanted))) + "\n");
            args = new ArrayList<>();
            for (String g : groups.keySet()) if (wanted.contains(g)) args.add(g);
        } else if (full) {
            args = new ArrayList<>(groups.keySet());
        }
        List<String> unknown = args.stream().filter(a -> !groups.containsKey(a)).toList();
        if (!unknown.isEmpty()) {
            System.out.println("No such group: " + String.join(", ", unknown) + " (see --list)");
            return 2;
        }
        int total = 0, bad = 0;
        List<String> failedGroups = new ArrayList<>();
        // A group that mostly waits (BESIDE) runs on a thread of its own beside the others, and is reported last.
        Map<String, Thread> beside = new LinkedHashMap<>();
        Map<String, Ran> done = new java.util.concurrent.ConcurrentHashMap<>();
        if (trace == null && args.size() > 1) {
            for (String g : args) {
                if (!BESIDE.contains(g)) continue;
                Thread th = new Thread(() -> done.put(g, one(groups.get(g))), "group-" + g);
                beside.put(g, th);
                th.start();
            }
        }
        List<String> order = new ArrayList<>();
        for (String g : args) if (!beside.containsKey(g)) order.add(g);
        order.addAll(beside.keySet());
        for (String g : order) {
            Ran r;
            if (beside.containsKey(g)) {
                try {
                    beside.get(g).join();
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
                r = ended(done, g);
            } else {
                if (trace != null) {
                    Path dir = Path.of(trace, g);
                    Files.createDirectories(dir);
                    Kit.classLog = dir.resolve("class-%p.log").toString();
                }
                r = one(groups.get(g));
            }
            Checks c = r.checks();
            List<String> failed = c.failed();
            total += c.count();
            bad += failed.size();
            if (!failed.isEmpty()) failedGroups.add(g);
            System.out.println((failed.isEmpty() ? "PASS " : "FAIL ") + g + "  (" + c.count() + " checks, " + String.format(java.util.Locale.ROOT, "%.1f", r.seconds()) + " s" + (beside.containsKey(g) ? ", beside the others" : "") + ")");
            for (String f : failed) System.out.println("     ✗ " + f);
        }
        System.out.println("\n" + (total - bad) + " of " + total + " checks passed" + (bad == 0 ? "" : ", " + bad + " failed"));
        writeRecord(failedGroups);
        boolean picked = !full && !changedOnly;   // groups named by hand prove too little to count as "passed"
        if (bad == 0 && total > 0 && !picked && trace == null) recordPass(tested, changed, full);
        return bad > 0 ? 1 : 0;
    }

    /** Groups that spend most of their time waiting (restore_repair waits for stopped restores' save turns to lapse): with
     *  more than one group to run, they run on a thread of their own beside the others. Each keeps to its own scratch
     *  folders and ports, and Sweep stops only the programs of the group that started them. */
    static final Set<String> BESIDE = Set.of("restore_repair");

    public record Ran(Checks checks, double seconds) {}

    /** What a group beside the others came to. One that left no result is a failure, never "passed" with no checks. */
    public static Ran ended(Map<String, Ran> done, String group) {
        Ran r = done.get(group);
        if (r != null) return r;
        Checks c = new Checks(true);
        c.check("the group ran to the end (it left no result)", false);
        return new Ran(c, 0);
    }

    /** Runs one group; whatever stops it part way (Java's own errors too, as out of memory) is a failed check of its own. */
    public static Ran one(Group grp) {
        Checks c = new Checks(true);
        long began = System.nanoTime();
        try {
            grp.run(c);
        } catch (Throwable e) {   // a group that stops part way is a failure, never a stop of the run
            String m = String.valueOf(e.getMessage());
            e.printStackTrace();   // (where it stopped, in the run's output: a one-line reason is often not enough to mend it)
            c.check("the group ran to the end (" + e.getClass().getSimpleName() + ": " + (m.length() > 160 ? m.substring(0, 160) : m) + ")", false);
        } finally {
            Sweep.started();
        }
        return new Ran(c, (System.nanoTime() - began) / 1e9);
    }

    /** GitHub's runs keep what failed, so the next push to the same PR reruns it (SCRIPTORIUM_TEST_RECORD: the folder). */
    static void writeRecord(List<String> failed) throws IOException {
        String d = System.getenv("SCRIPTORIUM_TEST_RECORD");
        if (d == null || d.isEmpty()) return;
        Files.createDirectories(Path.of(d));
        StringBuilder b = new StringBuilder();
        for (String g : failed) b.append(g).append('\n');
        Files.writeString(Path.of(d, "api-failed.txt"), b.toString(), StandardCharsets.UTF_8);
    }

    static void recordPass(Map<String, Object> now, List<String> changed, boolean full) throws IOException {
        Object last = Kit.load(lastPass, null);
        Map<String, Object> keep;
        if (full || !(last instanceof Map<?, ?>)) {
            keep = new TreeMap<>(now);
        } else {   // --changed: only the files that changed are now known to pass
            keep = new TreeMap<>(Py.asMap(last));
            for (String p : changed) {
                if (now.containsKey(p)) keep.put(p, now.get(p));
                else keep.remove(p);
            }
        }
        Files.writeString(lastPass, Json.write(keep, false) + "\n", StandardCharsets.UTF_8);
        Map<String, Object> lf = Py.asMap(Kit.load(lastFull, Map.of()));
        Map<String, Object> next = new LinkedHashMap<>();
        next.put("at", full ? System.currentTimeMillis() / 1000.0 : lf.getOrDefault("at", 0L));
        next.put("runs", full ? 0L : ((Number) lf.getOrDefault("runs", 0L)).longValue() + 1);
        Files.writeString(lastFull, Json.write(next, false), StandardCharsets.UTF_8);
    }
}
