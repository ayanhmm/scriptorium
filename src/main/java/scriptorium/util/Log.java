package scriptorium.util;

import java.io.IOException;
import java.io.PrintStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.logging.FileHandler;
import java.util.logging.Formatter;
import java.util.logging.Handler;
import java.util.logging.Level;
import java.util.logging.LogRecord;
import java.util.logging.Logger;

/**
 * Scriptorium's one logger (after Pixel Studios), on Java's own {@code java.util.logging}, so no library is needed.
 *
 * <p>The terminal shows what it showed before: the message alone, notes on the standard output, problems on the error
 * output. Once the server knows its stories folder, the same lines also go to {@code <stories>/.settings/logs/scriptorium.0.log}
 * with the time and the level (1 MB a file, the last 3 kept). How much is logged: {@code SCRIPTORIUM_LOG_LEVEL}
 * (debug, info, warn, error; info if not set) or server.json's {@code logLevel}.
 *
 * <p>Never log the secret link, a story's text or a request's body: a log is read by people looking into a problem.
 * A log that can't be written never stops the app.
 */
public final class Log {
    private Log() {}

    /** The variable that sets how much is logged. */
    public static final String LEVEL_ENV = "SCRIPTORIUM_LOG_LEVEL";
    /** The log file being written, inside the logs folder; older ones are scriptorium.1.log and scriptorium.2.log. */
    public static final String FILE = "scriptorium.0.log";
    private static final String PATTERN = "scriptorium.%g.log";
    private static final int FILE_BYTES = 1024 * 1024, FILES = 3;

    private static final Object FILE_ONLY = new Object();   // the mark of a line the terminal leaves out
    private static final Logger LOGGER = Logger.getLogger("scriptorium");
    private static volatile Handler file;

    static {
        LOGGER.setUseParentHandlers(false);   // Java's own console handler would print a second, two-line copy
        LOGGER.addHandler(new Terminal());
        LOGGER.setLevel(level(System.getenv(LEVEL_ENV), Level.INFO));
    }

    /** Something worth knowing: what the server did at start. */
    public static void info(String message) { LOGGER.log(Level.INFO, message); }

    /** A line for the log file only, never the terminal: the terminal keeps showing what it always showed. */
    public static void fileOnly(String message) { LOGGER.log(Level.INFO, message, FILE_ONLY); }

    /** A problem the server got past: a file it couldn't read or write, an add-on that didn't start. */
    public static void warn(String message) { LOGGER.log(Level.WARNING, message); }

    /** A problem with its cause, written out in full (the stack trace). */
    public static void warn(String message, Throwable cause) { LOGGER.log(Level.WARNING, message, cause); }

    /** A problem that stopped something: an unexpected error in a request, the port busy. */
    public static void error(String message) { LOGGER.log(Level.SEVERE, message); }

    /** An unexpected problem with its cause, written out in full (the stack trace). */
    public static void error(String message, Throwable cause) { LOGGER.log(Level.SEVERE, message, cause); }

    /** Detail only wanted when looking into a problem (level debug). */
    public static void debug(String message) { LOGGER.log(Level.FINE, message); }

    /** Whether debug lines are written, so a costly message is only made when it would be. */
    public static boolean debugOn() { return LOGGER.isLoggable(Level.FINE); }

    /** Sets how much is logged from a word (debug, info, warn, error); an empty or unknown word changes nothing.
     *  The variable {@link #LEVEL_ENV}, when set, wins over this (the config file's value). */
    public static void level(String word) {
        if (System.getenv(LEVEL_ENV) != null && !System.getenv(LEVEL_ENV).isBlank()) return;
        LOGGER.setLevel(level(word, LOGGER.getLevel()));
    }

    /** Also writes every line to {@code <dir>/scriptorium.0.log}. Called once the stories folder is known; a folder that
     *  can't be written leaves the terminal as the only log, with a warning. */
    public static synchronized void toFolder(Path dir) {
        terminalOnly();
        try {
            Files.createDirectories(dir);
            ownerOnly(dir);   // the log can name files and errors: only this computer's own user reads it
            FileHandler h = new FileHandler(dir.toString().replace("%", "%%") + "/" + PATTERN, FILE_BYTES, FILES, true);
            h.setEncoding("UTF-8");
            h.setFormatter(new Stamped());
            LOGGER.addHandler(h);
            file = h;
        } catch (IOException | RuntimeException e) {
            warn("The log can't be written to " + dir + ": " + e.getMessage());
        }
    }

    private static void ownerOnly(Path dir) {
        try { Files.setPosixFilePermissions(dir, java.nio.file.attribute.PosixFilePermissions.fromString("rwx------")); }
        catch (IOException | UnsupportedOperationException notPosix) { /* Windows: the folder keeps its usual rights */ }
    }

    /** Stops writing to the file (the tests, after trying a folder of their own). */
    public static synchronized void terminalOnly() {
        if (file != null) { LOGGER.removeHandler(file); file.close(); file = null; }
    }

    /** The level now in force (the tests). */
    static Level level() { return LOGGER.getLevel(); }

    static Level level(String word, Level otherwise) {
        if (word == null) return otherwise;
        return switch (word.strip().toLowerCase(Locale.ROOT)) {
            case "debug", "fine", "all" -> Level.FINE;
            case "info" -> Level.INFO;
            case "warn", "warning" -> Level.WARNING;
            case "error", "severe", "off" -> Level.SEVERE;
            default -> otherwise;
        };
    }

    /** The terminal: the message as it was always printed, notes to standard output and problems to the error output. */
    private static final class Terminal extends Handler {
        @Override public void publish(LogRecord r) {
            if (!isLoggable(r) || (r.getParameters() != null && r.getParameters().length > 0 && r.getParameters()[0] == FILE_ONLY)) return;
            PrintStream out = r.getLevel().intValue() >= Level.WARNING.intValue() ? System.err : System.out;
            out.println(r.getMessage());
            if (r.getThrown() != null) r.getThrown().printStackTrace(out);
        }
        @Override public void flush() { System.out.flush(); System.err.flush(); }
        @Override public void close() { flush(); }
    }

    /** The file: time, level, message, and the stack trace when there is one. */
    private static final class Stamped extends Formatter {
        private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss.SSS");
        @Override public String format(LogRecord r) {
            StringBuilder b = new StringBuilder(LocalDateTime.now().format(TIME)).append(' ')
                    .append(name(r.getLevel())).append(' ').append(r.getMessage()).append(System.lineSeparator());
            if (r.getThrown() != null) {
                java.io.StringWriter w = new java.io.StringWriter();
                r.getThrown().printStackTrace(new java.io.PrintWriter(w));
                b.append(w);
            }
            return b.toString();
        }
        private static String name(Level l) {
            if (l.intValue() >= Level.SEVERE.intValue()) return "ERROR";
            if (l.intValue() >= Level.WARNING.intValue()) return "WARN ";
            if (l.intValue() >= Level.INFO.intValue()) return "INFO ";
            return "DEBUG";
        }
    }
}
