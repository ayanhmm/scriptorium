package scriptorium.store;

import scriptorium.util.Computer;

import java.io.IOException;
import java.nio.file.AccessDeniedException;
import java.nio.file.FileSystemException;

/**
 * On Windows a file another program holds open (a virus scanner, OneDrive, the search index) can't be read, replaced or removed
 * for that moment. So what is done to a file is tried again for up to two seconds there. A Mac has no such moments: one try.
 */
final class Busy {
    private Busy() {}

    @FunctionalInterface
    interface Job<T> { T run() throws IOException; }

    @FunctionalInterface
    interface Step { void run() throws IOException; }

    private static final int[] WAITS = {10, 20, 40, 80, 150, 300, 400, 500, 500}, NONE = {};   // milliseconds

    static <T> T retry(Job<T> job) throws IOException { return retry(job, Computer.WINDOWS ? WAITS : NONE); }

    static void retry(Step step) throws IOException {
        retry(() -> {
            step.run();
            return null;
        });
    }

    static <T> T retry(Job<T> job, int[] waits) throws IOException {
        for (int i = 0; ; i++) {
            try {
                return job.run();
            } catch (FileSystemException e) {
                if (!held(e) || waits.length == 0) throw e;
                if (i == waits.length) throw new IOException("another program is using " + e.getFile() + ", or it may not be changed; try again in a moment", e);
                try {
                    Thread.sleep(waits[i]);
                } catch (InterruptedException stop) {
                    Thread.currentThread().interrupt();
                    throw e;
                }
            }
        }
    }

    /** "Access denied" or Windows' own "used by another process", which Java gives no class of its own; a missing file, say, is no reason to wait. */
    private static boolean held(FileSystemException e) { return e instanceof AccessDeniedException || e.getClass() == FileSystemException.class; }
}
