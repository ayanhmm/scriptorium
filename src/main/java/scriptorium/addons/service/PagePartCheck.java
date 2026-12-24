package scriptorium.addons.service;

import java.util.Locale;

/** What would break the page if a part went into it. A script goes inside the page's one script, styles inside its one style. */
final class PagePartCheck {
    private PagePartCheck() {}

    /** Why the part can't go in, or null. */
    static String problem(String kind, String t) {
        if (t.contains("__SERVER__") || t.contains("__DATA__")) return "a part may not hold __SERVER__ or __DATA__ (the page fills those in itself)";
        String low = t.toLowerCase(Locale.ROOT);
        if (kind.equals("js") && low.contains("</script")) return "a script part may not hold </script";
        if (kind.equals("js") && low.contains("<!--")) return "a script part may not hold <!-- (the page's script would not end where it should)";
        if (kind.equals("css") && low.contains("</style")) return "a style part may not hold </style";
        if (kind.equals("css")) {
            String css = t.replaceAll("/\\*[\\s\\S]*?\\*/", "");
            if (css.chars().filter(c -> c == '{').count() != css.chars().filter(c -> c == '}').count()) return "its braces don't balance, which would break every style after it";
        }
        return null;
    }
}
