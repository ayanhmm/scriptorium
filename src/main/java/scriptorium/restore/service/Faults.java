package scriptorium.restore.service;

import java.io.IOException;

/**
 * For the checks only: SCRIPTORIUM_RESTORE_FAULT makes one step of a restore fail ("stage", "backup", "out-2", "in-1",
 * "lost", or "back": the swap and the putting back both) or stops the program dead there ("crash-staged", "crash-out-2", "crash-in-1", "crash-done"), so each way a restore
 * can end part way is tried for real. Unset, nothing here does anything.
 */
final class Faults {
    private final String fault;

    Faults(String fault) { this.fault = fault == null ? "" : fault; }

    static Faults fromEnvironment() { return new Faults(System.getenv("SCRIPTORIUM_RESTORE_FAULT")); }

    /** Fails this step, if the checks asked for it. */
    void fail(String step) throws IOException {
        if (fault.equals(step)) throw new IOException("(a failure the checks asked for at " + step + ")");
    }

    /** Stops the program here, with no cleaning up, if the checks asked for it. */
    void crash(String step) {
        if (fault.equals("crash-" + step)) Runtime.getRuntime().halt(70);
    }

    boolean is(String step) { return fault.equals(step); }
}
