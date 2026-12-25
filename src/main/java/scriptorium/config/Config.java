package scriptorium.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Where things are, and this computer's settings (settings.txt: "name = value" per line, # for notes). Every address
 * outside this computer that the pages use is a setting, never written into the code. The file is made from
 * src/main/resources/configs/settings-template.txt the first time; it is not in git.
 */
public final class Config {
    /** The settings the pages get (window.SCRIPTORIUM_CONFIG), in this order. */
    public static final List<String> PAGE_KEYS = List.of("googleClientId", "feedbackUrl", "contactEmail", "googleSignInScript", "googleDriveApi", "googleDriveUpload");
    private static final List<String> URL_KEYS = List.of("feedbackUrl", "googleSignInScript", "googleDriveApi", "googleDriveUpload");
    private static final Pattern HTTPS = Pattern.compile("https://[^\\s\"'<>]+");
    private static final Pattern EMAIL = Pattern.compile("[^@\\s]+@[^@\\s]+\\.[^@\\s]+");
    private static final Pattern CLIENT_ID = Pattern.compile("[\\w.-]+");
    public static final int DEFAULT_PORT = 7466;
    /** The request limits (per caller, per minute). */
    public static final List<String> LIMIT_KEYS = List.of("requestsPerMinute", "heavyRequestsPerMinute");

    /** The app's folder (the Scriptorium folder), its parts, and where the stories live. */
    public final Path home, staticDir, defaults, addOnsDir, library;
    /** Where the running server keeps its log: {@code <stories>/.settings/logs/}. A name starting with a dot is never listed as a story. */
    public final Path logs;
    /** The files in src/main/resources/configs/ the app reads. */
    public final Path storageRules, demoStory;
    /** The page settings (always every key of PAGE_KEYS, "" when off), the port asked for (-1: none, so the default; 0: any free one), and notes about lines that were ignored. */
    public final Map<String, String> page = new LinkedHashMap<>();
    public final int port;
    /** How many requests one caller may make in a minute, all and heavy (-1: not set, so the built-in number; 0: no limit). */
    public final long requestsPerMinute, heavyRequestsPerMinute;
    public final List<String> notes = new ArrayList<>();

    /** The app's folder is the one run.sh names; the stories are in its user-data/ unless another folder is given. */
    public static Config load(String dataDir) throws IOException {
        Path home = Path.of(System.getProperty("scriptorium.home", ".")).toAbsolutePath().normalize();
        Path library = dataDir != null && !dataDir.isEmpty() ? Path.of(dataDir).toAbsolutePath().normalize() : home.resolve("user-data");
        return new Config(home, library, home.resolve("settings.txt"));
    }

    public Config(Path home, Path library, Path settings) throws IOException {
        this.home = home;
        this.staticDir = home.resolve("static");
        this.defaults = home.resolve("src/main/resources/configs");
        this.storageRules = defaults.resolve("storage-rules.json");
        this.demoStory = defaults.resolve("demo-story.json");
        String ad = System.getenv("SCRIPTORIUM_ADDONS");   // (the checks use a folder of their own)
        this.addOnsDir = ad != null && !ad.isEmpty() ? Path.of(ad).toAbsolutePath().normalize() : home.resolve("user-additional-features");
        this.library = library;
        this.logs = library.resolve(".settings").resolve("logs");
        for (String k : PAGE_KEYS) page.put(k, "");
        if (!Files.exists(settings) && Files.exists(defaults.resolve("settings-template.txt"))) {
            Files.copy(defaults.resolve("settings-template.txt"), settings);
        }
        int p = -1;
        long all = -1, heavy = -1;
        List<String> lines = Files.exists(settings) ? Files.readAllLines(settings, StandardCharsets.UTF_8) : List.of();
        for (int n = 1; n <= lines.size(); n++) {
            String line = lines.get(n - 1).strip();
            if (line.isEmpty() || line.startsWith("#")) continue;
            int eq = line.indexOf('=');
            String k = eq < 0 ? line : line.substring(0, eq).strip(), v = eq < 0 ? "" : line.substring(eq + 1).strip();
            if (eq < 0 || !(page.containsKey(k) || k.equals("port") || LIMIT_KEYS.contains(k))) {
                notes.add("line " + n + " ignored (not a known setting: " + line.substring(0, Math.min(40, line.length())) + ")");
            } else if (k.equals("port")) {
                if (v.isEmpty()) continue;
                try {
                    p = Integer.parseInt(v);
                    if (p < 0 || p > 65535) throw new NumberFormatException();
                } catch (NumberFormatException e) {
                    p = -1;
                    notes.add("port ignored (not a port number)");
                }
            } else if (LIMIT_KEYS.contains(k)) {
                if (v.isEmpty()) continue;
                long w = wholeNumber(v);
                if (w < 0) notes.add(k + " ignored (not a whole number; 0 means no limit)");
                else if (k.equals("requestsPerMinute")) all = w;
                else heavy = w;
            } else if (URL_KEYS.contains(k) && !v.isEmpty() && !HTTPS.matcher(v).matches()) {
                notes.add(k + " ignored (it must be an https:// address)");
            } else if (k.equals("contactEmail") && !v.isEmpty() && !EMAIL.matcher(v).matches()) {
                notes.add("contactEmail ignored (not an email address)");
            } else if (k.equals("googleClientId") && !v.isEmpty() && !CLIENT_ID.matcher(v).matches()) {
                notes.add("googleClientId ignored (it should look like 123-abc.apps.googleusercontent.com)");
            } else {
                page.put(k, v);
            }
        }
        this.port = p;
        this.requestsPerMinute = all;
        this.heavyRequestsPerMinute = heavy;
    }

    /** A whole number of 0 or more, or -1 when the text is not one. */
    static long wholeNumber(String v) {
        if (!v.matches("\\d{1,12}")) return -1;
        return Long.parseLong(v);
    }
}
