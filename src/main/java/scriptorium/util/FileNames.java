package scriptorium.util;

import java.util.regex.Pattern;

/** Names Windows does not take for a file or a folder. */
public final class FileNames {
    private FileNames() {}

    /** Names Windows keeps for devices, whatever follows a dot. */
    private static final Pattern RESERVED = Pattern.compile("(?i)(con|prn|aux|nul|conin\\$|conout\\$|(com|lpt)[0-9¹²³]) *(\\..*)?", Pattern.DOTALL);
    private static final Pattern REFUSED = Pattern.compile("[<>:\"/\\\\|?*\\x00-\\x1f]|[ .]$");

    public static boolean reserved(String name) { return RESERVED.matcher(name).matches(); }

    /** Could a file on Windows have this name? (One ending in a dot or a space would quietly be another file there.) */
    public static boolean fineOnWindows(String name) { return !name.isEmpty() && !reserved(name) && !REFUSED.matcher(name).find(); }
}
