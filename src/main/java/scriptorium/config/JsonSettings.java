package scriptorium.config;

import scriptorium.util.Json;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The settings kept as JSON (as Pixel Studios keeps them): the built-in file in src/main/resources/configs/, and the
 * owner's own copy in &lt;stories&gt;/.settings/configs/ holding only the values that differ. Each file has an "about"
 * line. A file that is not JSON is named in a note and the built-in values are used instead.
 */
public final class JsonSettings {
    private JsonSettings() {}

    /** The names in server.json. */
    public static final String SERVER = "server.json", PORT = "port", REQUESTS_PER_MINUTE = "requestsPerMinute", HEAVY_REQUESTS_PER_MINUTE = "heavyRequestsPerMinute", LOG_LEVEL = "logLevel", SLOW_REQUEST_MS = "slowRequestMs";
    /** The names in addresses.json (the same as the page settings, Config.PAGE_KEYS). */
    public static final String ADDRESSES = "addresses.json", GOOGLE_CLIENT_ID = "googleClientId", FEEDBACK_URL = "feedbackUrl", CONTACT_EMAIL = "contactEmail",
            GOOGLE_SIGN_IN_SCRIPT = "googleSignInScript", GOOGLE_DRIVE_API = "googleDriveApi", GOOGLE_DRIVE_UPLOAD = "googleDriveUpload";
    /** Every file, and the names each may hold. */
    public static final Map<String, List<String>> FILES = Map.of(
            SERVER, List.of(PORT, REQUESTS_PER_MINUTE, HEAVY_REQUESTS_PER_MINUTE, LOG_LEVEL, SLOW_REQUEST_MS),
            ADDRESSES, List.of(GOOGLE_CLIENT_ID, FEEDBACK_URL, CONTACT_EMAIL, GOOGLE_SIGN_IN_SCRIPT, GOOGLE_DRIVE_API, GOOGLE_DRIVE_UPLOAD));

    /**
     * One file's values as text ("" for an empty one), in the file's order; an empty map when the file is missing. Unknown
     * names, and values that are not text or a whole number, are left out with a note. notePrefix names the file in a note.
     */
    public static Map<String, String> read(Path file, String name, List<String> notes, String notePrefix) {
        Map<String, String> out = new LinkedHashMap<>();
        if (!Files.isRegularFile(file)) return out;
        Map<String, Object> o;
        try {
            String text = Files.readString(file, StandardCharsets.UTF_8);
            o = Json.object(text.startsWith("\uFEFF") ? text.substring(1) : text);   // (some Windows editors put a mark in front)
        } catch (IOException e) {
            o = null;
        }
        if (o == null) {
            notes.add(notePrefix + " is not readable JSON, so its values were not used (settings.txt or the built-in ones are)");
            return out;
        }
        List<String> known = FILES.get(name);
        for (Map.Entry<String, Object> e : o.entrySet()) {
            String k = e.getKey();
            Object v = e.getValue();
            if (k.equals("about")) continue;
            if (!known.contains(k)) notes.add(notePrefix + ": " + k + " ignored (not a known setting)");
            else if (v instanceof String s) out.put(k, s.strip());
            else if (v instanceof Number n && n.doubleValue() == Math.rint(n.doubleValue())) out.put(k, String.valueOf(n.longValue()));
            else if (v == null) out.put(k, "");
            else notes.add(notePrefix + ": " + k + " ignored (it must be text or a whole number)");
        }
        return out;
    }
}
