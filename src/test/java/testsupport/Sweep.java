package testsupport;

import java.io.IOException;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** The checks clean up after themselves: scratch folders left by earlier runs, and servers a group left running. */
public final class Sweep {
    private Sweep() {}

    /** The programs each group started, by the thread the group runs on (a group can run beside the others). */
    private static final Map<Thread, List<Process>> RUNNING = new HashMap<>();

    static {
        Runtime.getRuntime().addShutdownHook(new Thread(Sweep::all));
    }

    /** A program a check started: it is stopped when its group ends, whatever happened. */
    public static synchronized Process keep(Process p) {
        RUNNING.computeIfAbsent(Thread.currentThread(), t -> new ArrayList<>()).add(p);
        return p;
    }

    /** Stops every program this group (this thread) started that is still running. */
    public static synchronized void started() {
        List<Process> mine = RUNNING.remove(Thread.currentThread());
        if (mine != null) for (Process p : mine) Kit.end(p);
    }

    /** At the end of the run: every program any group left. */
    private static synchronized void all() {
        for (List<Process> l : RUNNING.values()) for (Process p : l) Kit.end(p);
        RUNNING.clear();
    }

    /** Every folder and file under f readable, writable and openable again before it goes (a folder walk could stop at a locked one). */
    private static void unlock(java.io.File f) {
        f.setReadable(true);
        f.setWritable(true);
        f.setExecutable(true);
        java.io.File[] in = f.isDirectory() && !Files.isSymbolicLink(f.toPath()) ? f.listFiles() : null;
        if (in != null) for (java.io.File x : in) unlock(x);
    }

    /** Scratch folders older than ten minutes go (a folder a check made unreadable too). */
    public static void old() {
        Path tmp = Path.of(System.getProperty("java.io.tmpdir"));
        int gone = 0;
        try (DirectoryStream<Path> d = Files.newDirectoryStream(tmp, Kit.TMP_PREFIX + "*")) {
            for (Path p : d) {
                try {
                    if (System.currentTimeMillis() - Files.getLastModifiedTime(p).toMillis() <= 600_000) continue;
                    unlock(p.toFile());
                    AppFolder.delete(p);
                    gone++;
                } catch (IOException | RuntimeException skip) {
                    // (one that can't go stays for the next run)
                }
            }
        } catch (IOException none) {
            return;
        }
        if (gone > 0) System.out.println("(cleared " + gone + " scratch folders left by earlier runs)");
    }
}
