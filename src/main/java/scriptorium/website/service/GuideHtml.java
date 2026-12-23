package scriptorium.website.service;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The little Markdown the guide for AI agents uses, as HTML for /import. */
final class GuideHtml {
    private GuideHtml() {}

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
    static String of(String md) {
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
            if (tableRow(ln)) {   // a line that is only "|", or one that does not end in "|", is no table row
                List<List<String>> rows = new ArrayList<>();
                while (i < lines.length && tableRow(lines[i])) {
                    String row = lines[i].strip();
                    List<String> cells = new ArrayList<>();
                    for (String c : row.substring(1, row.length() - 1).split("(?<!\\\\)\\|", -1)) cells.add(c.strip());
                    if (!cells.stream().allMatch(c -> c.matches(":?-+:?"))) rows.add(cells);
                    i++;
                }
                if (rows.isEmpty()) rows.add(List.of());   // (only a separator row: an empty table, not a crash)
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

    private static boolean tableRow(String ln) { String r = ln.strip(); return ln.startsWith("|") && r.length() > 1 && r.endsWith("|"); }

    private static String ul(List<String> items) {
        StringBuilder b = new StringBuilder("<ul>");
        for (String x : items) b.append("<li>").append(x).append("</li>");
        return b.append("</ul>").toString();
    }
}
