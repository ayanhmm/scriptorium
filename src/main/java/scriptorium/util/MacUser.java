package scriptorium.util;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Who is using this Mac: saved with each change, so people sharing a story see who changed what. */
public final class MacUser {
    private MacUser() {}

    /** The Mac user's full name (as the Mac shows it), or their short name; SCRIPTORIUM_WRITER instead, when it is set. */
    public static String name() {
        String fixed = System.getenv("SCRIPTORIUM_WRITER");   // (the checks name the writer Tester, as the Mac app's test mode does)
        if (fixed != null && !fixed.isBlank()) return fixed.strip();
        try {
            Process p = new ProcessBuilder("id", "-F").redirectErrorStream(true).start();
            String full = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8).strip();
            if (p.waitFor() == 0 && !full.isEmpty()) return full;
        } catch (IOException | InterruptedException e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
        }
        return System.getProperty("user.name", "");
    }
}
