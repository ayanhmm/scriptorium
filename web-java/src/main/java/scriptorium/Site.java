package scriptorium;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The website's pages, put together once at start and served at their clean addresses, to anyone on this Mac (they hold
 * nothing private): the front page (/homepage, and /homepage/&lt;section&gt;), the privacy page (/privacy, /privacy/&lt;section&gt;),
 * the import guide (/import), the 404 page, /config.js (the settings the pages use, from settings.txt), /site.js, the
 * front page's pictures and clips, and the guide for AI agents as a skill file. A section's address is the same page,
 * marked noindex, which scrolls itself to that section.
 */
public final class Site {
    private static final Pattern ROUTE = Pattern.compile("data-route=\"([\\w-]+)\"");
    private static final Pattern RANGE = Pattern.compile("bytes=(\\d*)-(\\d*)");
    private static final Pattern ASSET = Pattern.compile("/(img|video)/([A-Za-z0-9][A-Za-z0-9._-]{0,80})");
    final String landing, privacy, importPage, notFound, configJs, siteJs, aiGuide;
    final Set<String> homeRoutes, privacyRoutes;
    final Path staticDir;

    Site(Config cfg, Pages pages) throws IOException {
        staticDir = cfg.staticDir;
        landing = Pages.read(staticDir.resolve("landing.html"));
        String docCss = Pages.read(staticDir.resolve("doc.css"));
        docCss = docCss.substring(docCss.indexOf('\n') + 1);   // (its first line is a note for whoever edits it)
        privacy = docPage("privacy.html", docCss);
        String imp = docPage("import.html", docCss);
        if (imp.split("<!--__GUIDE__-->", -1).length != 2) throw new IOException("import.html needs one <!--__GUIDE__--> slot");
        importPage = imp.replace("<!--__GUIDE__-->", mdHtml(pages.aiGuide));
        notFound = Pages.read(staticDir.resolve("404.html"));
        siteJs = Pages.read(staticDir.resolve("site.js"));
        aiGuide = pages.aiGuide;
        configJs = configJs(cfg.page);
        homeRoutes = routes(landing);
        privacyRoutes = routes(privacy);
    }

    private String docPage(String name, String css) throws IOException {
        String page = Pages.read(staticDir.resolve(name));
        if (page.split("/\\*__DOC_CSS__\\*/", -1).length != 2) throw new IOException(name + " needs one /*__DOC_CSS__*/ slot");
        return page.replace("/*__DOC_CSS__*/\n", css);
    }

    private static Set<String> routes(String html) {
        Set<String> out = new LinkedHashSet<>();
        Matcher m = ROUTE.matcher(html);
        while (m.find()) out.add(m.group(1));
        return out;
    }

    /** The settings the pages use (window.SCRIPTORIUM_CONFIG), from settings.txt; every "<" escaped, so nothing in it can close a script. */
    static String configJs(Map<String, String> page) {
        StringBuilder b = new StringBuilder("/* Written by the server from settings.txt when it starts. Edit settings.txt, then restart. */\nwindow.SCRIPTORIUM_CONFIG = {\n");
        for (String k : Config.PAGE_KEYS) b.append("  ").append(k).append(": ").append(Json.write(page.getOrDefault(k, ""))).append(",\n");
        b.append("  // the feedback form's address, only if it is a plain https link ('' when none is set): the one check every page uses\n");
        b.append("  feedback: function () { var u = this.feedbackUrl; return typeof u === 'string' && /^https:\\/\\/[^\\s\"'\\u003c>]+$/.test(u) ? u : ''; }\n};\n");
        return b.toString();
    }

    /** A page of the website for this address, or null when the address isn't one of theirs. */
    boolean serve(Http h) throws IOException {
        String p = h.path, q = h.ex.getRequestURI().getRawQuery() == null ? "" : "?" + h.ex.getRequestURI().getRawQuery();
        switch (p) {
            case "/homepage.html", "/index.html" -> { redirect(h, "/homepage" + q); return true; }
            case "/privacy.html" -> { redirect(h, "/privacy" + q); return true; }
            case "/import.html" -> { redirect(h, "/import" + q); return true; }
            case "/choose-story", "/choose-story.html" -> { redirect(h, "/" + q); return true; }   // (the website's app is this server's stories screen)
            case "/homepage" -> { h.html(200, landing); return true; }
            case "/privacy" -> { h.html(200, privacy); return true; }
            case "/import" -> { h.html(200, importPage); return true; }
            case "/404.html" -> { h.html(200, notFound); return true; }
            case "/config.js" -> { h.send(200, configJs.getBytes(StandardCharsets.UTF_8), "text/javascript; charset=utf-8", null); return true; }
            case "/site.js" -> { h.send(200, siteJs.getBytes(StandardCharsets.UTF_8), "text/javascript; charset=utf-8", null); return true; }
            case "/AI-IMPORT-SKILL.md" -> { h.send(200, aiGuide.getBytes(StandardCharsets.UTF_8), "text/markdown; charset=utf-8", null); return true; }
            default -> { }
        }
        if (p.length() > 1 && p.endsWith("/") && (p.equals("/homepage/") || p.equals("/privacy/") || p.equals("/import/") || section(p.substring(0, p.length() - 1)) != null)) {
            redirect(h, p.substring(0, p.length() - 1) + q);   // a closing slash goes to the clean address
            return true;
        }
        if (p.endsWith(".html") && section(p.substring(0, p.length() - 5)) != null) {
            redirect(h, p.substring(0, p.length() - 5) + q);
            return true;
        }
        String sec = section(p);
        if (sec != null) {
            h.html(200, sec.replace("<meta charset=\"utf-8\">", "<meta charset=\"utf-8\">\n<meta name=\"robots\" content=\"noindex\">"));
            return true;
        }
        Matcher m = ASSET.matcher(p);
        if (m.matches()) {
            Path f = staticDir.resolve(m.group(1)).resolve(m.group(2));
            if (!Disk.isFile(f)) return false;
            String n = m.group(2), type = n.endsWith(".webp") ? "image/webp" : n.endsWith(".mp4") ? "video/mp4" : n.endsWith(".png") ? "image/png" : "application/octet-stream";
            byte[] all = Files.readAllBytes(f);
            Matcher r = RANGE.matcher(String.valueOf(h.header("Range")));
            if (r.matches() && (!r.group(1).isEmpty() || !r.group(2).isEmpty())) {   // part of a clip, as Safari asks for one (review 2026-12-09 #26)
                long first, last;
                if (r.group(1).isEmpty()) { first = Math.max(0, all.length - Long.parseLong(r.group(2))); last = all.length - 1; }
                else { first = Long.parseLong(r.group(1)); last = r.group(2).isEmpty() ? all.length - 1 : Math.min(Long.parseLong(r.group(2)), all.length - 1); }
                if (first > last || first >= all.length) {
                    h.send(416, new byte[0], type, Map.of("Content-Range", "bytes */" + all.length, "Accept-Ranges", "bytes"));
                    return true;
                }
                h.send(206, java.util.Arrays.copyOfRange(all, (int) first, (int) last + 1), type, Map.of("Cache-Control", "public, max-age=3600", "Accept-Ranges", "bytes", "Content-Range", "bytes " + first + "-" + last + "/" + all.length));
                return true;
            }
            h.send(200, all, type, Map.of("Cache-Control", "public, max-age=3600", "Accept-Ranges", "bytes"));
            return true;
        }
        return false;
    }

    /** The page for /homepage/&lt;section&gt; or /privacy/&lt;section&gt;, or null. */
    private String section(String p) {
        if (p.startsWith("/homepage/") && homeRoutes.contains(p.substring("/homepage/".length()))) return landing;
        if (p.startsWith("/privacy/") && privacyRoutes.contains(p.substring("/privacy/".length()))) return privacy;
        return null;
    }

    private static void redirect(Http h, String to) throws IOException {
        h.send(308, new byte[0], "text/html; charset=utf-8", Map.of("Location", to));
    }

    // ----- the little Markdown the guide uses, as HTML for /import

    private static String esc(String s) { return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"); }

    private static String inline(String t) {
        String s = esc(t);
        s = Pattern.compile("`([^`]+)`").matcher(s).replaceAll(r -> Matcher.quoteReplacement("<code>" + r.group(1) + "</code>"));
        return s.replaceAll("\\*\\*(.+?)\\*\\*", "<strong>$1</strong>");
    }

    private static final Pattern HEAD = Pattern.compile("(#{1,3}) (.*)");
    private static final Pattern ITEM = Pattern.compile("(\\s*)(-|\\d+\\.) (.*)");
    private static final Pattern BREAK = Pattern.compile("(#{1,3} |```|\\||\\s*(-|\\d+\\.) ).*", Pattern.DOTALL);

    /** Headings, paragraphs, lists (one level of nesting), tables, code blocks, `code` and **bold**: what the guide uses. Its front matter is for agents and is left out. */
    static String mdHtml(String md) {
        md = md.replaceFirst("\\A---\n(?s:.*?)\n---\n", "");
        String[] lines = md.split("\n", -1);
        List<String> out = new ArrayList<>();
        int i = 0;
        while (i < lines.length) {
            String ln = lines[i];
            if (ln.startsWith("```")) {
                int j = i + 1;
                while (j < lines.length && !lines[j].startsWith("```")) j++;
                out.add("<pre><code>" + esc(String.join("\n", java.util.Arrays.copyOfRange(lines, i + 1, Math.min(j, lines.length)))) + "</code></pre>");
                i = j + 1;
                continue;
            }
            Matcher hm = HEAD.matcher(ln);
            if (hm.matches()) {
                int n = hm.group(1).length();
                out.add("<h" + n + ">" + inline(hm.group(2)) + "</h" + n + ">");
                i++;
                continue;
            }
            if (ln.startsWith("|")) {
                List<List<String>> rows = new ArrayList<>();
                while (i < lines.length && lines[i].startsWith("|")) {
                    String row = lines[i].strip();
                    List<String> cells = new ArrayList<>();
                    for (String c : row.substring(1, row.length() - 1).split("(?<!\\\\)\\|", -1)) cells.add(c.strip());
                    if (!cells.stream().allMatch(c -> c.matches(":?-+:?"))) rows.add(cells);
                    i++;
                }
                StringBuilder t = new StringBuilder("<div class=\"tbl\"><table><tr>");
                for (String c : rows.get(0)) t.append("<th>").append(inline(c)).append("</th>");
                t.append("</tr>");
                for (List<String> r : rows.subList(1, rows.size())) {
                    t.append("<tr>");
                    for (String c : r) t.append("<td>").append(inline(c)).append("</td>");
                    t.append("</tr>");
                }
                out.add(t.append("</table></div>").toString());
                continue;
            }
            Matcher im = ITEM.matcher(ln);
            if (im.matches()) {
                String tag = Character.isDigit(im.group(2).charAt(0)) ? "ol" : "ul";
                List<String> items = new ArrayList<>();
                while (i < lines.length) {
                    Matcher m2 = ITEM.matcher(lines[i]);
                    if (!m2.matches()) break;
                    items.add((m2.group(1).isEmpty() ? "" : "  ") + inline(m2.group(3)));
                    i++;
                }
                List<String> html = new ArrayList<>(), nested = new ArrayList<>();
                for (String it : items) {   // one level of nesting, as the guide uses
                    if (it.startsWith("  ")) nested.add(it.substring(2));
                    else {
                        if (!nested.isEmpty()) { html.set(html.size() - 1, html.get(html.size() - 1) + ul(nested)); nested.clear(); }
                        html.add(it);
                    }
                }
                if (!nested.isEmpty()) html.set(html.size() - 1, html.get(html.size() - 1) + ul(nested));
                StringBuilder l = new StringBuilder("<" + tag + ">");
                for (String x : html) l.append("<li>").append(x).append("</li>");
                out.add(l.append("</").append(tag).append(">").toString());
                continue;
            }
            if (!ln.strip().isEmpty()) {
                List<String> para = new ArrayList<>(List.of(ln));
                i++;
                while (i < lines.length && !lines[i].strip().isEmpty() && !BREAK.matcher(lines[i]).matches()) para.add(lines[i++]);
                out.add("<p>" + inline(String.join(" ", para)) + "</p>");
                continue;
            }
            i++;
        }
        return String.join("\n", out);
    }

    private static String ul(List<String> items) {
        StringBuilder b = new StringBuilder("<ul>");
        for (String x : items) b.append("<li>").append(x).append("</li>");
        return b.append("</ul>").toString();
    }
}
