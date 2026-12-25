package scriptorium.util;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

/** The time, written the ways Scriptorium writes it. */
public final class Times {
    private Times() {}

    private static final DateTimeFormatter NAME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");
    private static final DateTimeFormatter CLOCK = DateTimeFormatter.ofPattern("HH:mm:ss");
    private static final DateTimeFormatter ISO = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");

    /** The time as backups are named: yyyyMMdd-HHmmss (local time). */
    public static String timeName() { return LocalDateTime.now().format(NAME); }

    /** The time as versions are named: the same, in UTC (writers in other time zones share a story's versions, and the newest must sort last for all). */
    public static String utcTimeName() { return LocalDateTime.now(ZoneOffset.UTC).format(NAME); }

    /** The time of day a save answers with (HH:mm:ss). */
    public static String clock() { return LocalDateTime.now().format(CLOCK); }

    /** Now, as yyyy-MM-ddTHH:mm:ss (local time). */
    public static String isoNow() { return LocalDateTime.now().format(ISO); }

    /** The same, this many days ago. */
    public static String isoDaysAgo(int days) { return LocalDateTime.now().minusDays(days).format(ISO); }
}
