package scriptorium.story.pieces;

import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** A text as it is kept (paragraphs, or plain text in older files), as it is read, and what a scene's card says of it. The same as the page's paraStr, wordCount and sceneSnippet. */
public final class Paragraphs {
    private static final int PREVIEW = 300;
    private static final Pattern OLD_SPEAKER = Pattern.compile("(^|\\n)\\u27e6d:([^\\u27e7\\n]{1,80})\\u27e7");
    private static final Pattern SPEAKER = Pattern.compile("(^|\\n)\\u27e6dn\\u27e7([^\\n]*?)\\u27e6/dn\\u27e7");
    private static final Pattern LINK = Pattern.compile("\\[([^\\[\\]\\n]{1,600})\\]\\(#[nf]:[A-Za-z0-9_-]{1,20}\\)");
    private static final Pattern MARK = Pattern.compile("\\u27e6/?[a-z]+(?::[^\\u27e7\\n]{0,80})?\\u27e7");
    private static final Pattern WORD_GAP = Pattern.compile(Js.SPACE + "+"), LINE_GAP = Pattern.compile(Js.SPACE + "*\\n" + Js.SPACE + "*");

    private Paragraphs() {}

    public static String text(Object kept) {
        if (kept instanceof String s) return s;
        List<String> lines = new ArrayList<>();
        for (Object p : Json.listOrEmpty(kept)) {
            Map<String, Object> m = Json.map(p);
            lines.add(m != null && m.get("t") instanceof String t ? t : "");
        }
        return String.join("\n", lines);
    }

    public static long words(String text) {
        String s = Js.trim(plain(text));
        return s.isEmpty() ? 0 : WORD_GAP.split(s).length;
    }

    public static String preview(String text) {
        String s = Js.trim(LINE_GAP.matcher(plain(text)).replaceAll("  \u00b7  "));
        return Js.cut(s, PREVIEW);
    }

    /** Without links and formatting marks. */
    private static String plain(String text) {
        String s = OLD_SPEAKER.matcher(text).replaceAll("$1$2 :: ");
        s = SPEAKER.matcher(s).replaceAll("$1$2 :: ");
        return MARK.matcher(LINK.matcher(s).replaceAll("$1")).replaceAll("");
    }
}
