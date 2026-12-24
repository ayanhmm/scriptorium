package scriptorium.pages.service;

import scriptorium.addons.api.AddOnPage;
import scriptorium.pages.api.Pages;
import scriptorium.store.dao.app.StaticFilesDao;
import scriptorium.util.Computer;
import scriptorium.util.Json;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The story page and the stories screen, with their data filled in. */
public final class PagesService implements Pages {
    private static final String ICON_LINKS = "<link rel=\"icon\" type=\"image/png\" href=\"/favicon.png\"><link rel=\"apple-touch-icon\" href=\"/apple-touch-icon.png\">";

    /** The story page (with __SERVER__ and __DATA__ still to fill), the stories screen (with <!--__BOOT__--> to fill), the guide for AI agents, the product's name. */
    private final String storyPage, home, aiGuide, product;
    private final AddOnPage addOns;
    private final StaticFilesDao files;

    public PagesService(StaticFilesDao files, AddOnPage addOns) throws IOException {
        this.files = files;
        this.addOns = addOns;
        PageAssembler assembler = new PageAssembler(files);
        storyPage = Computer.words(addOns.intoPage(assembler.assemble()));   // each installed add-on's parts in their places
        Matcher name = Pattern.compile("var APP_NAME = '([^']+)'").matcher(storyPage);
        product = name.find() ? name.group(1) : "Scriptorium";
        aiGuide = files.page("ai-guide.md").strip() + "\n";
        String h = Computer.words(assembler.home());
        int sv = storyPage.indexOf("__SERVER__"), dt = storyPage.indexOf("__DATA__");
        if (sv < 0 || dt < 0 || storyPage.indexOf("__SERVER__", sv + 1) >= 0 || storyPage.indexOf("__DATA__", dt + 1) >= 0) throw new IOException("the story page needs one __SERVER__ and one __DATA__");
        if (h.split("<!--__AIGUIDE__-->", -1).length != 2 || aiGuide.toLowerCase(Locale.ROOT).contains("</script")) throw new IOException("home.html needs one <!--__AIGUIDE__--> slot, and the guide may not hold </script");
        home = h.replace("<!--__AIGUIDE__-->", aiGuide);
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
        String boot = ICON_LINKS + "<script>window.__LIB=" + Json.write(library) + ";window.__TL_SERVER={};window.__ADDONS=" + Json.write(on) + ";</script>";   // (the add-ons installed: the stories screen asks before a place of theirs)
        return home.replace("<!--__BOOT__-->", boot);
    }

    @Override
    public String storyWith(Object data, Map<String, Object> server) {
        String page = storyPage;
        if (server != null) page = page.replaceFirst("</head>", Matcher.quoteReplacement(ICON_LINKS + "</head>"));
        int a = page.indexOf("__SERVER__"), b = page.indexOf("__DATA__");   // filled in one pass, by place (review 2026-12-09 #17: a folder or writer named "…__DATA__…" was filled again)
        String sv = server == null ? "null" : Json.write(server), dt = Json.write(data, false);
        if (a < b) return page.substring(0, a) + sv + page.substring(a + "__SERVER__".length(), b) + dt + page.substring(b + "__DATA__".length());
        return page.substring(0, b) + dt + page.substring(b + "__DATA__".length(), a) + sv + page.substring(a + "__SERVER__".length());
    }

    @Override
    public byte[] icon(String name) { return files.icon(name); }
}
