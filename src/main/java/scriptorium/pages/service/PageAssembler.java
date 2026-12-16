package scriptorium.pages.service;

import scriptorium.store.dao.app.StaticFilesDao;

import java.io.IOException;
import java.util.List;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Puts the story page together from its parts (static/page/page.html with each {@code <!--#include part-->} line replaced
 * by that part). The parts are small files to edit; the page they make is one page.
 */
final class PageAssembler {
    private static final Pattern INCLUDE = Pattern.compile("<!--#include ([\\w./-]+)-->\n");

    private final StaticFilesDao files;

    PageAssembler(StaticFilesDao files) { this.files = files; }

    String assemble() throws IOException {
        String html = files.page("page.html");
        TreeSet<String> listed = new TreeSet<>();
        Matcher m = INCLUDE.matcher(html);
        StringBuilder out = new StringBuilder(), styles = new StringBuilder();
        while (m.find()) {
            String part = m.group(1);
            if (!files.isPagePart(part)) throw new IOException("page/page.html includes " + part + ", which is not a file in page/");
            String text = files.page(part);
            if (!text.endsWith("\n")) throw new IOException("page/" + part + " must end with a line break");
            listed.add(part);
            if (part.endsWith(".css")) styles.append(text);
            m.appendReplacement(out, Matcher.quoteReplacement(text));
        }
        m.appendTail(out);
        for (String kind : List.of("css", "js")) {   // a part that is not in the page would silently do nothing
            for (String rel : files.pageParts(kind)) {
                if (!listed.contains(rel)) throw new IOException("page/" + rel + " is not included by page/page.html");
            }
        }
        String css = styles.toString().replaceAll("/\\*[\\s\\S]*?\\*/", "");   // a stray or unclosed rule breaks every rule after it
        if (count(css, '{') != count(css, '}')) throw new IOException("the braces of the page's stylesheet (page/css/) do not balance");
        return out.toString();
    }

    private static int count(String s, char c) {
        int n = 0;
        for (int i = 0; i < s.length(); i++) if (s.charAt(i) == c) n++;
        return n;
    }
}
