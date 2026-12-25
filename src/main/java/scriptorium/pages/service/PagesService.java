package scriptorium.pages.service;

import scriptorium.addons.api.AddOnPage;
import scriptorium.addons.api.AddOnView;
import scriptorium.pages.api.Pages;
import scriptorium.store.dao.app.StaticFilesDao;
import scriptorium.util.Computer;
import scriptorium.util.Json;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The story page and the stories screen, with their data filled in. */
public final class PagesService implements Pages {
    private static final String ICON_LINKS = "<link rel=\"icon\" type=\"image/png\" href=\"/favicon.png\"><link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">";

    /** The views the app itself knows; an add-on may bring more. One whose add-on is missing still has its page, which says so. */
    private static final List<String> VIEWS = List.of("chart", "scenes", "connections", "table", "writing");
    /** The read-only copy, which has every view. */
    private static final String ALL = "";

    /** A page as made for these add-ons. */
    private record Made(Set<String> addOns, String page) {}

    /** The story page's own parts, before the add-ons'; the page with them (with __SERVER__ and __DATA__ still to fill), the stories screen and Site Settings (with <!--__BOOT__--> to fill), the guide for AI agents, the product's name. */
    private final String parts, home, settings, guide, aiGuide, product, open;
    private final Map<String, Made> made = new ConcurrentHashMap<>();
    private final AddOnPage addOns;
    private final StaticFilesDao files;

    public PagesService(StaticFilesDao files, AddOnPage addOns) throws IOException {
        this.files = files;
        this.addOns = addOns;
        PageAssembler assembler = new PageAssembler(files);
        parts = assembler.assemble();
        String storyPage = page(ALL);
        Matcher name = Pattern.compile("var APP_NAME = '([^']+)'").matcher(storyPage);
        product = name.find() ? name.group(1) : "Scriptorium";
        aiGuide = files.page("ai-guide.md").strip() + "\n";
        String h = Computer.words(assembler.home());
        int sv = storyPage.indexOf("__SERVER__"), dt = storyPage.indexOf("__DATA__");
        if (sv < 0 || dt < 0 || storyPage.indexOf("__SERVER__", sv + 1) >= 0 || storyPage.indexOf("__DATA__", dt + 1) >= 0) throw new IOException("the story page needs one __SERVER__ and one __DATA__");
        if (h.split("<!--__AIGUIDE__-->", -1).length != 2 || aiGuide.toLowerCase(Locale.ROOT).contains("</script")) throw new IOException("home.html needs one <!--__AIGUIDE__--> slot, and the guide may not hold </script");
        open = files.page("open-story.html");
        home = h.replace("<!--__AIGUIDE__-->", aiGuide);
        settings = Computer.words(assembler.settings());
        guide = Computer.words(assembler.guide());
    }

    /** Each add-on's parts in their places; made again only when one was turned on or off. */
    private String page(String view) {
        Set<String> on = Set.copyOf(addOns.ids());
        Made m = made.get(view);
        if (m == null || !m.addOns().equals(on)) {
            m = new Made(on, Computer.words(addOns.intoPage(parts, view.equals(ALL) ? null : view)));
            made.put(view, m);
        }
        return m.page();
    }

    @Override
    public String product() { return product; }

    @Override
    public String aiGuide() { return aiGuide; }

    /** Every "<" in the data is escaped, so a title like <!--<script> can never end the script early. */
    @Override
    public String homeWith(Map<String, Object> library) {
        Map<String, Object> on = new LinkedHashMap<>();
        for (String id : addOns.ids()) on.put(id, true);
        String boot = ICON_LINKS + "<script>window.__LIB=" + Json.write(library) + ";window.__TL_SERVER={};window.__ADDONS=" + Json.write(on) + ";window.__ADDONS_OFF=" + Json.write(addOns.off()) + ";</script>";   // (the add-ons that are on: the stories screen asks before a place of theirs)
        return home.replace("<!--__BOOT__-->", boot);
    }

    @Override
    public String settingsWith(Map<String, Object> about) {
        return settings.replace("<!--__BOOT__-->", ICON_LINKS + "<script>window.__LIB=" + Json.write(about) + ";</script>");
    }

    /** (item 30) An add-on on its own has only its own view. */
    @Override
    public String guideWith(Map<String, Object> about) {
        return guide.replace("<!--__BOOT__-->", ICON_LINKS + "<script>window.__LIB=" + Json.write(about) + ";</script>");   // (every "<" in it is written \\u003c: a part's text can never end the script)
    }

    @Override
    public Set<String> views() {
        if (addOns.aloneView() != null) return Set.of(addOns.aloneView());
        Set<String> all = new LinkedHashSet<>(VIEWS);
        for (AddOnView v : addOns.views()) all.add(v.key());
        return all;
    }

    /** The page is told which view it is, and which add-on each of the others needs (view, views). */
    @Override
    public String storyPage(String view, Object data, Map<String, Object> server) {
        Map<String, Object> about = new LinkedHashMap<>(server), others = new LinkedHashMap<>();
        for (AddOnView v : addOns.views()) {
            Map<String, Object> o = new LinkedHashMap<>(v.about());
            o.put("addon", v.addOn());
            others.put(v.key(), o);
        }
        about.put("view", view);
        about.put("views", others);
        if (addOns.aloneView() != null) about.put("tool", addOns.aloneView());   // (item 30: the left menu shows only this view, and Settings)
        return filled(page(view).replaceFirst("</head>", Matcher.quoteReplacement(ICON_LINKS + "</head>")), data, about);
    }

    @Override
    public String aloneView() { return addOns.aloneView(); }

    @Override
    public String copyWith(Object data) { return filled(page(ALL), data, null); }

    @Override
    public String openStory(String name) { return open.replace("__STORY__", Json.write(name)); }

    private static String filled(String page, Object data, Map<String, Object> server) {
        int a = page.indexOf("__SERVER__"), b = page.indexOf("__DATA__");   // filled in one pass, by place (review 2026-12-09 #17: a folder or writer named "…__DATA__…" was filled again)
        String sv = server == null ? "null" : Json.write(server), dt = Json.write(data, false);
        if (a < b) return page.substring(0, a) + sv + page.substring(a + "__SERVER__".length(), b) + dt + page.substring(b + "__DATA__".length());
        return page.substring(0, b) + dt + page.substring(b + "__DATA__".length(), a) + sv + page.substring(a + "__SERVER__".length());
    }

    @Override
    public byte[] icon(String name) { return files.icon(name); }
}
