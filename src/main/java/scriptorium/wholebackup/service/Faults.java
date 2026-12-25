package scriptorium.wholebackup.service;

/**
 * For the checks only: SCRIPTORIUM_BACKUP_FAULT stops the program dead at one point, the first time it is reached or, with "-2" after it, the second ("crash-make": after a story
 * is in the zip; "crash-staged": a story read back is put together but not moved in; "crash-aside": a story being
 * replaced is moved aside, the new one not yet in), so a stop part way is tried for real. Unset, nothing here does anything.
 */
final class Faults {
    private final String fault;

    Faults(String fault) { this.fault = fault == null ? "" : fault; }

    static Faults fromEnvironment() { return new Faults(System.getenv("SCRIPTORIUM_BACKUP_FAULT")); }

    private final java.util.Map<String, Integer> seen = new java.util.HashMap<>();

    /** Stops here if asked: "crash-step" the first time the step is reached, "crash-step-2" the second time. */
    void crash(String step) {
        if (fault.isEmpty()) return;
        int n = seen.merge(step, 1, Integer::sum);
        if (fault.equals("crash-" + step + (n == 1 ? "" : "-" + n)) || (n == 1 && fault.equals("crash-" + step + "-1"))) Runtime.getRuntime().halt(70);
    }
}
