package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.website.api.Website;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * The website's pages at their clean addresses: /homepage (and /homepage/&lt;section&gt;), /privacy (and its sections),
 * /import, the 404 page, /config.js, /site.js and the guide for AI agents.
 */
final class WebsiteRoute implements Route {
    private final Website website;

    WebsiteRoute(Website website) { this.website = website; }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        String p = h.path, q = h.ex.getRequestURI().getRawQuery() == null ? "" : "?" + h.ex.getRequestURI().getRawQuery();
        switch (p) {
            case "/homepage.html", "/index.html" -> redirect(h, "/homepage" + q);
            case "/privacy.html" -> redirect(h, "/privacy" + q);
            case "/import.html" -> redirect(h, "/import" + q);
            case "/choose-story", "/choose-story.html" -> redirect(h, "/" + q);   // (the website's app is this server's stories screen)
            case "/homepage" -> page(h, website.landing());
            case "/privacy" -> page(h, website.privacy());
            case "/import" -> page(h, website.importGuide());
            case "/404.html" -> h.html(200, website.notFound());
            case "/config.js" -> file(h, website.configJs(), "text/javascript; charset=utf-8");
            case "/site.js" -> file(h, website.siteJs(), "text/javascript; charset=utf-8");
            case "/AI-IMPORT-SKILL.md" -> file(h, website.aiGuide(), "text/markdown; charset=utf-8");
            default -> {
                return section(h, p, q);
            }
        }
        return true;
    }

    /** A page's section. A section's address is the same page, marked noindex. */
    private boolean section(Http h, String p, String q) throws IOException {
        if (p.length() > 1 && p.endsWith("/") && (p.equals("/homepage/") || p.equals("/privacy/") || p.equals("/import/") || website.section(p.substring(0, p.length() - 1)) != null)) {
            redirect(h, p.substring(0, p.length() - 1) + q);   // a closing slash goes to the clean address
            return true;
        }
        if (p.endsWith(".html") && website.section(p.substring(0, p.length() - 5)) != null) {
            redirect(h, p.substring(0, p.length() - 5) + q);
            return true;
        }
        String page = website.section(p);
        if (page == null) return false;
        page(h, page.replace("<meta charset=\"utf-8\">", "<meta charset=\"utf-8\">\n<meta name=\"robots\" content=\"noindex\">"));
        return true;
    }

    /** The website's files are the same for everyone and every request: tagged, and the browser asks each time (no-cache) so an update shows at once. */
    private static void file(Http h, String text, String type) throws IOException {
        h.sendTagged(200, text.getBytes(StandardCharsets.UTF_8), null, type, "no-cache", null);
    }

    private static void page(Http h, String html) throws IOException {
        file(h, html, "text/html; charset=utf-8");
    }

    private static void redirect(Http h, String to) throws IOException {
        h.send(308, new byte[0], "text/html; charset=utf-8", Map.of("Location", to));
    }
}
