package scriptorium.website.service;

import scriptorium.config.Config;
import scriptorium.store.dao.app.SiteFilesDao;
import scriptorium.website.api.Website;

import java.io.IOException;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The front page, the privacy page, the import guide, the 404 page and what they load. A section's address is the same
 * page, which scrolls itself to that section.
 */
public final class WebsiteService implements Website {
    private static final Pattern ROUTE = Pattern.compile("data-route=\"([\\w-]+)\"");

    private final SiteFilesDao files;
    private final String landing, privacy, importPage, notFound, configJs, siteJs, aiGuide;
    private final Set<String> homeSections, privacySections;

    public WebsiteService(SiteFilesDao files, Map<String, String> pageSettings, String aiGuide) throws IOException {
        this.files = files;
        landing = styled("landing.html", "LANDING_CSS", "landing.css");
        privacy = styled("privacy.html", "DOC_CSS", "doc.css");
        String imp = styled("import.html", "DOC_CSS", "doc.css");
        if (imp.split("<!--__GUIDE__-->", -1).length != 2) throw new IOException("import.html needs one <!--__GUIDE__--> slot");
        importPage = imp.replace("<!--__GUIDE__-->", GuideHtml.of(aiGuide));
        notFound = files.read("404.html");
        siteJs = files.read("site.js");
        this.aiGuide = aiGuide;
        configJs = ConfigScript.of(Config.PAGE_KEYS, pageSettings);
        homeSections = sections(landing);
        privacySections = sections(privacy);
    }

    /** A page with its style sheet put into its one slot. The sheet's first line is a note for whoever edits it: left out. */
    private String styled(String name, String slot, String sheet) throws IOException {
        String page = files.read(name), mark = "/*__" + slot + "__*/", css = files.read(sheet);
        if (page.split(Pattern.quote(mark), -1).length != 2) throw new IOException(name + " needs one " + mark + " slot");
        return page.replace(mark + "\n", css.substring(css.indexOf('\n') + 1));
    }

    private static Set<String> sections(String html) {
        Set<String> out = new LinkedHashSet<>();
        Matcher m = ROUTE.matcher(html);
        while (m.find()) out.add(m.group(1));
        return out;
    }

    @Override public String landing() { return landing; }
    @Override public String privacy() { return privacy; }
    @Override public String importGuide() { return importPage; }
    @Override public String notFound() { return notFound; }
    @Override public String configJs() { return configJs; }
    @Override public String siteJs() { return siteJs; }
    @Override public String aiGuide() { return aiGuide; }

    @Override
    public String section(String path) {
        if (path.startsWith("/homepage/") && homeSections.contains(path.substring("/homepage/".length()))) return landing;
        if (path.startsWith("/privacy/") && privacySections.contains(path.substring("/privacy/".length()))) return privacy;
        return null;
    }

    @Override
    public Asset asset(String kind, String name) throws IOException {
        byte[] bytes = files.asset(kind, name);
        if (bytes == null) return null;
        String type = name.endsWith(".webp") ? "image/webp" : name.endsWith(".mp4") ? "video/mp4" : name.endsWith(".png") ? "image/png" : "application/octet-stream";
        return new Asset(bytes, type);
    }
}
