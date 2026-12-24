package scriptorium.util;

import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Which kind of computer Scriptorium runs on (the owner, 2026-12-24: everything works on Windows too), and what is said and
 * started differently there. The other places that differ are ComputerUser, and Links, Busy and Trash in store.
 * SCRIPTORIUM_COMPUTER (mac, windows, linux) says another kind: only for trying the words and choices out elsewhere.
 */
public final class Computer {
    private Computer() {}

    private static final String KIND = kind(System.getenv("SCRIPTORIUM_COMPUTER"), System.getProperty("os.name", ""));
    public static final boolean WINDOWS = KIND.equals("windows");
    /** The command that builds and starts the app. */
    public static final String RUN = WINDOWS ? "run.bat" : "./run.sh";

    private static final Pattern KEYS = Pattern.compile("([⌃⌥⇧⌘]+)(-click)?");

    static String kind(String said, String osName) {
        String s = (said == null || said.isBlank() ? osName : said).strip().toLowerCase(Locale.ROOT);
        return s.startsWith("win") ? "windows" : s.startsWith("mac") ? "mac" : "linux";
    }

    /** Opens an address in the usual browser. */
    public static void openPage(String url) throws IOException { new ProcessBuilder(pageCommand(KIND, url)).start(); }

    static List<String> pageCommand(String kind, String url) {
        return switch (kind) {
            case "windows" -> List.of("rundll32", "url.dll,FileProtocolHandler", url);
            case "mac" -> List.of("open", url);
            default -> List.of("xdg-open", url);
        };
    }

    /** The app's own text as this computer's user should read it: changed only on Windows. Never given anything the writer wrote. */
    public static String words(String text) { return WINDOWS ? forWindows(text) : text; }

    /** ⇧⌘Z is Ctrl+Shift+Z, ⌥-click is Alt-click, the Trash is the Recycle Bin, Finder is File Explorer. */
    static String forWindows(String text) {
        String t = text.replace("You can put them back from there.", "You can put them back from there. If the Trash cannot take them, they go into the deleted-stories folder beside your stories.")
                .replace("the Trash", "the Recycle Bin").replace("in Finder", "in File Explorer").replace("this Mac", "this PC").replace("your Mac", "your PC");
        Matcher m = KEYS.matcher(t);
        StringBuilder out = new StringBuilder(t.length() + 256);
        while (m.find()) {
            String k = m.group(1);
            String keys = (k.contains("⌘") || k.contains("⌃") ? "Ctrl+" : "") + (k.contains("⌥") ? "Alt+" : "") + (k.contains("⇧") ? "Shift+" : "");
            m.appendReplacement(out, m.group(2) == null ? keys : keys.substring(0, keys.length() - 1) + m.group(2));
        }
        return m.appendTail(out).toString();
    }
}
