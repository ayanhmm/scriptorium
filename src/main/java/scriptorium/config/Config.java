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
 * Where things are, and this computer's settings. The built-in values are JSON files in src/main/resources/configs/
 * (server.json, addresses.json); the owner's own values are JSON files of the same names in &lt;stories&gt;/.settings/configs/;
 * an older settings.txt ("name = value" per line) is still read, between the two. Every address outside this computer that
 * the pages use is a setting, never written into the code.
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
    public final Path home, staticDir, defaults, addOnsDir, library, guideDir;
    /** Where the running server keeps its log: {@code <stories>/.settings/logs/}. A name starting with a dot is never listed as a story. */
    public final Path logs;
    /** Where the owner's own settings are kept, one JSON file each with only the values that differ: {@code <stories>/.settings/configs/}. */
    public final Path ownConfigs;
    /** The files in src/main/resources/configs/ the app reads. */
    public final Path storageRules, demoStory;
    /** The page settings (always every key of PAGE_KEYS, "" when off), the port asked for (-1: none, so the default; 0: any free one), and notes about lines that were ignored. */
    public final Map<String, String> page = new LinkedHashMap<>();
    public final int port;
    /** How many requests one caller may make in a minute, all and heavy (-1: not set, so the built-in number; 0: no limit). */
    public final long requestsPerMinute, heavyRequestsPerMinute;
    /** How much is logged: debug, info, warn or error (util/Log). */
    public final String logLevel;
    /** (A2) A request that takes longer than this many milliseconds is written to the log (-1: not set, so the built-in 1000; 0: off). */
    public final long slowRequestMs;
    public final List<String> notes = new ArrayList<>();
    /**
     * (item 30, as in Pixel Studios) One add-on on its own: the id of the add-on whose view is the only one this server
     * shows, as an add-on's start.sh asks (SCRIPTORIUM_TOOL, or --tool); "" for the whole app.
     */
    public final String tool;
    private static final Pattern TOOL = Pattern.compile("[a-z][a-z0-9-]{0,40}");

    /** The app's folder is the one run.sh names; the stories are in its user-data/ unless another folder is given. */
    public static Config load(String dataDir) throws IOException { return load(dataDir, null); }

    /** tool: the add-on asked for with --tool, or null for SCRIPTORIUM_TOOL's. */
    public static Config load(String dataDir, String tool) throws IOException {
        Path home = Path.of(System.getProperty("scriptorium.home", ".")).toAbsolutePath().normalize();
        Path library = dataDir != null && !dataDir.isEmpty() ? Path.of(dataDir).toAbsolutePath().normalize() : home.resolve("user-data");
        String t = tool != null ? tool : System.getenv("SCRIPTORIUM_TOOL");
        return new Config(home, library, home.resolve("settings.txt"), t == null ? "" : t.strip());
    }

    public Config(Path home, Path library, Path settings) throws IOException { this(home, library, settings, ""); }

    /** tool: one add-on's id, or "" for the whole app; anything else is refused (IllegalArgumentException), so the app does not start. */
    public Config(Path home, Path library, Path settings, String tool) throws IOException {
        if (toolProblem(tool) != null) throw new IllegalArgumentException(toolProblem(tool));
        this.tool = tool;
        this.home = home;
        this.staticDir = home.resolve("static");
        this.defaults = home.resolve("src/main/resources/configs");
        this.storageRules = defaults.resolve("storage-rules.json");
        this.demoStory = defaults.resolve("demo-story.json");
        String ad = System.getenv("SCRIPTORIUM_ADDONS");   // (the checks use a folder of their own)
        this.addOnsDir = ad != null && !ad.isEmpty() ? Path.of(ad).toAbsolutePath().normalize() : home.resolve("user-additional-features");
        String gd = System.getenv("SCRIPTORIUM_GUIDE");   // the user's guide, /guide (the checks use a folder of their own)
        this.guideDir = gd != null && !gd.isEmpty() ? Path.of(gd).toAbsolutePath().normalize() : home.resolve("docs").resolve("guide");
        this.library = library;
        this.logs = library.resolve(".settings").resolve("logs");
        this.ownConfigs = library.resolve(".settings").resolve("configs");
        for (String k : PAGE_KEYS) page.put(k, "");
        // Each value comes from the first of: the owner's JSON in <stories>/.settings/configs/, settings.txt (still read, never
        // rewritten or deleted, and no longer made), the built-in JSON in src/main/resources/configs/. (--port, given at start, comes before all.)
        Map<String, List<String[]>> raw = new LinkedHashMap<>();   // name -> each {value, where it came from}, the first source last
        for (String file : List.of(JsonSettings.SERVER, JsonSettings.ADDRESSES)) {
            JsonSettings.read(defaults.resolve(file), file, notes, "built-in " + file).forEach((k, v) -> raw.computeIfAbsent(k, x -> new ArrayList<>()).add(new String[] {v, "built-in " + file}));
        }
        List<String> lines = Files.exists(settings) ? Files.readAllLines(settings, StandardCharsets.UTF_8) : List.of();
        for (int n = 1; n <= lines.size(); n++) {
            String line = lines.get(n - 1).strip();
            if (line.isEmpty() || line.startsWith("#")) continue;
            int eq = line.indexOf('=');
            String k = eq < 0 ? line : line.substring(0, eq).strip(), v = eq < 0 ? "" : line.substring(eq + 1).strip();
            if (eq < 0 || !(page.containsKey(k) || k.equals("port") || LIMIT_KEYS.contains(k))) {
                notes.add("settings.txt: line " + n + " ignored (not a known setting: " + line.substring(0, Math.min(40, line.length())) + ")");
            } else if (!v.isEmpty() || page.containsKey(k)) {
                raw.computeIfAbsent(k, x -> new ArrayList<>()).add(new String[] {v, "settings.txt"});
            }
        }
        for (String file : List.of(JsonSettings.SERVER, JsonSettings.ADDRESSES)) {
            String where = ".settings/configs/" + file;
            JsonSettings.read(ownConfigs.resolve(file), file, notes, where).forEach((k, v) -> raw.computeIfAbsent(k, x -> new ArrayList<>()).add(new String[] {v, where}));
        }
        int p = -1;
        long all = -1, heavy = -1, slow = -1;
        String level = "info";
        for (Map.Entry<String, List<String[]>> e : raw.entrySet()) {   // for each setting, the first source whose value is good (a bad one is named, and the next source used)
            String k = e.getKey();
            List<String[]> from = e.getValue();
            for (int i = from.size() - 1; i >= 0; i--) {
                String v = from.get(i)[0], where = from.get(i)[1];
                String why = problem(k, v);
                if (why != null) {
                    notes.add(where + ": " + k + " ignored (" + why + ")");
                    continue;
                }
                if (k.equals("port")) {
                    if (v.isEmpty()) continue;
                    p = Integer.parseInt(v);
                } else if (LIMIT_KEYS.contains(k)) {
                    if (v.isEmpty()) continue;
                    if (k.equals("requestsPerMinute")) all = wholeNumber(v);
                    else heavy = wholeNumber(v);
                } else if (k.equals(JsonSettings.SLOW_REQUEST_MS)) {
                    if (v.isEmpty()) continue;
                    slow = wholeNumber(v);
                } else if (k.equals(JsonSettings.LOG_LEVEL)) {
                    if (v.isEmpty()) continue;
                    level = v;
                } else {
                    page.put(k, v);
                }
                break;
            }
        }
        this.port = p;
        this.requestsPerMinute = all;
        this.heavyRequestsPerMinute = heavy;
        this.logLevel = level;
        this.slowRequestMs = slow;
    }

    /** Why this can't name an add-on to run on its own, or null when it can ("" is the whole app). */
    public static String toolProblem(String tool) {
        if (tool == null || tool.isEmpty() || TOOL.matcher(tool).matches()) return null;
        return "SCRIPTORIUM_TOOL (or --tool) needs an add-on's id, lowercase letters, digits and dashes, like maps; not " + tool.substring(0, Math.min(41, tool.length()));
    }

    /** Why a value can't be used, or null when it can. */
    private static String problem(String k, String v) {
        if (v.isEmpty()) return null;
        if (k.equals("port")) return wholeNumber(v) < 0 || wholeNumber(v) > 65535 ? "not a port number" : null;
        if (LIMIT_KEYS.contains(k)) return wholeNumber(v) < 0 ? "not a whole number; 0 means no limit" : null;
        if (k.equals(JsonSettings.SLOW_REQUEST_MS)) return wholeNumber(v) < 0 ? "not a whole number of milliseconds; 0 switches it off" : null;
        if (k.equals(JsonSettings.LOG_LEVEL)) return List.of("debug", "info", "warn", "error").contains(v) ? null : "it must be debug, info, warn or error";
        if (URL_KEYS.contains(k) && !HTTPS.matcher(v).matches()) return "it must be an https:// address";
        if (k.equals("contactEmail") && !EMAIL.matcher(v).matches()) return "not an email address";
        if (k.equals("googleClientId") && !CLIENT_ID.matcher(v).matches()) return "it should look like 123-abc.apps.googleusercontent.com";
        return null;
    }

    /** A whole number of 0 or more, or -1 when the text is not one. */
    static long wholeNumber(String v) {
        if (!v.matches("\\d{1,12}")) return -1;
        return Long.parseLong(v);
    }
}
