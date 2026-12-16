package scriptorium.store;

import java.util.concurrent.atomic.AtomicLong;

/** How many files have been read since the server started. The checks use it, so that a typical request never starts reading more of them. */
public final class ReadCounter {
    private ReadCounter() {}

    private static final AtomicLong READS = new AtomicLong();
    /** Only the checks ask for the count (SCRIPTORIUM_COUNT_READS=1); otherwise its address doesn't exist. */
    public static final boolean SHOWN = "1".equals(System.getenv("SCRIPTORIUM_COUNT_READS"));

    public static void one() { READS.incrementAndGet(); }

    public static long soFar() { return READS.get(); }
}
