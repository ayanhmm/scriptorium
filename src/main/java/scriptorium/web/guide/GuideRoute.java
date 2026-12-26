package scriptorium.web.guide;

import scriptorium.guide.api.Guide;
import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.pages.api.Pages;
import scriptorium.website.api.Website;

import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/**
 * The user's guide: "/guide" (its first part), "/guide/&lt;part&gt;" (a part by its file's name, without .md) and
 * "/guide/pictures/&lt;file&gt;"; and "/api/guide", the parts' names and titles only (for the page's "go to anything" box). It needs the secret, as every page of the app does. A name that is not a part's, or that tries to step
 * out of docs/guide/ (.., an escaped / or \, a shortcut), is the 404 page. What the address says after "?" (back) is only for the page.
 */
public final class GuideRoute implements Route {
    private static final String AT = "/guide", PICTURES = "/guide/pictures/", LIST = "/api/guide";
    private final Guide guide;
    private final Pages pages;
    private final Website website;
    private final Supplier<Map<String, Object>> site;

    public GuideRoute(Guide guide, Pages pages, Website website, Supplier<Map<String, Object>> site) {
        this.guide = guide;
        this.pages = pages;
        this.website = website;
        this.site = site;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        String p = h.path;
        if (p.equals(LIST)) {
            if (body != null) return false;
            List<Map<String, Object>> names = new ArrayList<>();
            for (Map<String, Object> part : guide.parts()) names.add(Map.of("name", part.get("name"), "title", part.get("title")));
            h.json(200, Map.of("parts", names));
            return true;
        }
        if (!p.equals(AT) && !p.startsWith(AT + "/")) return false;
        if (p.startsWith(PICTURES)) {
            String name = p.substring(PICTURES.length());
            String type = guide.pictureType(name);
            byte[] pic = type == null ? null : guide.picture(name);
            if (pic == null) h.html(404, website.notFound());
            else h.sendTagged(200, pic, null, type, "private, no-cache", null);
            return true;
        }
        String part = p.length() > AT.length() + 1 ? p.substring(AT.length() + 1) : "";
        if (part.equals("/") || p.equals(AT + "/")) part = "";
        List<Map<String, Object>> parts = guide.parts();
        if (!part.isEmpty() && !guide.has(part)) {
            h.html(404, website.notFound());
            return true;
        }
        Map<String, Object> about = new LinkedHashMap<>(site.get());
        about.put("name", pages.product());
        about.put("parts", parts);
        about.put("part", part.isEmpty() && !parts.isEmpty() ? parts.get(0).get("name") : part);
        h.html(200, pages.guideWith(about));
        return true;
    }
}
