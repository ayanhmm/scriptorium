package scriptorium.util;

import testsupport.Checks;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.logging.Level;

/** Test group: log. The one logger: the file it keeps, what goes to the terminal only, and a folder it can't write. */
public final class LogTest {
    private LogTest() {}

    public static void run(Checks c) throws IOException {
        Path dir = Files.createTempDirectory("scriptorium-log-check-");
        try {
            Path logs = dir.resolve(".settings").resolve("logs");
            Log.toFolder(logs);
            Log.info("a note at start");
            Log.fileOnly("a line for the file only");
            Log.error("an unexpected error answering GET /api/stories", new IllegalStateException("made by the check"));
            Log.terminalOnly();
            Path file = logs.resolve(Log.FILE);
            String text = Files.exists(file) ? Files.readString(file) : "";
            c.check("the log is kept in the stories folder's .settings/logs", Files.exists(file), logs);
            c.check("each line has the time and the level", text.matches("(?s)\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d:\\d\\d\\.\\d{3} INFO  a note at start.*"), text);
            c.check("a line can go to the file only", text.contains("INFO  a line for the file only"));
            c.check("an unexpected error is written with its stack trace", text.contains("ERROR an unexpected error answering GET /api/stories") && text.contains("IllegalStateException: made by the check") && text.contains("\tat "), text);
            Path rolled = dir.resolve("rolled");
            Log.toFolder(rolled);
            String line = "x".repeat(1000);
            for (int i = 0; i < 4000; i++) Log.fileOnly(line);   // about 4 MB: more than the three 1 MB files hold
            Log.terminalOnly();
            long files, biggest;
            try (var listing = Files.list(rolled)) {
                var kept = listing.filter(f -> f.getFileName().toString().matches("scriptorium\\.\\d\\.log")).toList();
                files = kept.size();
                biggest = kept.stream().mapToLong(f -> f.toFile().length()).max().orElse(0);
            }
            c.check("the log has a size limit and keeps only a few old files", files == 3 && biggest <= 1024 * 1024 + 2048, files + " files, biggest " + biggest);
            Path blocked = dir.resolve("not-a-folder");
            Files.writeString(blocked, "a file where the folder should be");
            boolean went = true;
            try {
                Log.toFolder(blocked.resolve("logs"));
                Log.info("still running");
            } catch (RuntimeException e) {
                went = false;
            }
            Log.terminalOnly();
            c.check("a log that can't be written never stops the app", went);
            c.check("the words for how much is logged are understood", Log.level("debug", Level.INFO) == Level.FINE && Log.level("warn", Level.INFO) == Level.WARNING
                    && Log.level("error", Level.INFO) == Level.SEVERE && Log.level("nonsense", Level.INFO) == Level.INFO && Log.level(null, Level.WARNING) == Level.WARNING);
        } finally {
            try (var s = Files.walk(dir)) {
                s.sorted(java.util.Comparator.reverseOrder()).forEach(p -> p.toFile().delete());
            }
        }
    }
}
