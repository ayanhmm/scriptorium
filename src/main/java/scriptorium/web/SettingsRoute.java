package scriptorium.web;

import java.io.IOException;
import java.util.Map;
import java.util.regex.Pattern;
import scriptorium.http.Http;
import scriptorium.http.Route;

/** "/settings" was a page until 2026-12-26. Site Settings is a pop-up now, so an old link goes to Home with it open, at the same part. */
final class SettingsRoute implements Route {
    private static final Pattern PART = Pattern.compile("[a-z]{1,20}");

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.equals("/settings")) return false;
        String part = h.query.get("part");
        h.send(302, new byte[0], "text/plain", Map.of("Location", "/?popup=settings" + (part != null && PART.matcher(part).matches() ? "." + part : "")));
        return true;
    }
}
