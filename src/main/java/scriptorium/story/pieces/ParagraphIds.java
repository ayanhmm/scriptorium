package scriptorium.story.pieces;

import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A text as paragraphs, each with an id that stays while it is edited, moved or added around: so a merge can say for
 * certain "this paragraph changed". The same ids as the page's paraList gives.
 */
public final class ParagraphIds {
    private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{N}']+");
    private static final double ALIKE = 0.34;
    private static final int NONE = -1;

    private final String[] lines, oldLines;
    private final List<Object> old;
    /** For each line, the old paragraph it is; and the old ones already given to a line. */
    private final int[] at;
    private final boolean[] taken;

    private ParagraphIds(String text, List<Object> old) {
        this.lines = text.split("\n", -1);
        this.old = old;
        this.oldLines = old.stream().map(ParagraphIds::words).toArray(String[]::new);
        this.at = new int[lines.length];
        this.taken = new boolean[old.size()];
        Arrays.fill(at, NONE);
    }

    /** The text's paragraphs, [{id, t}], with the ids of the old ones they are (old: the text's paragraphs before, or null). */
    public static List<Object> of(String text, Object old) {
        ParagraphIds p = new ParagraphIds(text, Json.listOrEmpty(asParagraphs(old)));
        p.sameWords();
        if (!p.old.isEmpty()) {
            p.alike();
            p.leftBetween();
        }
        return p.named();
    }

    /** An older file's plain text gets ids made from its words, so everyone who reads it gives it the same; null stays null. */
    static Object asParagraphs(Object kept) { return kept instanceof String s ? of(s, null) : kept; }

    private static String words(Object paragraph) {
        Map<String, Object> m = Json.map(paragraph);
        return m != null && m.get("t") instanceof String t ? t : "";
    }

    private void give(int line, int oldOne) {
        at[line] = oldOne;
        taken[oldOne] = true;
    }

    private void sameWords() {
        Map<String, Deque<Integer>> byWords = new HashMap<>();
        for (int i = 0; i < oldLines.length; i++) byWords.computeIfAbsent(oldLines[i], k -> new ArrayDeque<>()).add(i);
        for (int i = 0; i < lines.length; i++) {
            Deque<Integer> same = byWords.get(lines[i]);
            if (same != null && !same.isEmpty()) give(i, same.poll());
        }
    }

    /** An edited line is the old one most like it, between the same neighbours. */
    private void alike() {
        for (int i = 0; i < lines.length; i++) {
            if (at[i] != NONE || Js.blank(lines[i])) continue;
            int best = NONE;
            double most = ALIKE;
            for (int j = before(i) + 1; j < after(i); j++) {
                if (taken[j] || Js.blank(oldLines[j])) continue;
                double s = likeness(lines[i], oldLines[j]);
                if (s > most) {
                    most = s;
                    best = j;
                }
            }
            if (best != NONE) give(i, best);
        }
    }

    /** What is left between two kept paragraphs: as many as were there before, so they pair up in order. */
    private void leftBetween() {
        for (int i = 0; i < lines.length; i++) {
            if (at[i] != NONE) continue;
            int first = i;
            while (i < lines.length && at[i] == NONE) i++;
            List<Integer> free = new ArrayList<>();
            for (int j = (first > 0 ? at[first - 1] : NONE) + 1; j < (i < lines.length ? at[i] : oldLines.length); j++) if (!taken[j]) free.add(j);
            if (free.size() == i - first) for (int k = 0; k < free.size(); k++) give(first + k, free.get(k));
        }
    }

    private int before(int line) {
        for (int j = line - 1; j >= 0; j--) if (at[j] != NONE) return at[j];
        return NONE;
    }

    private int after(int line) {
        for (int j = line + 1; j < lines.length; j++) if (at[j] != NONE) return at[j];
        return oldLines.length;
    }

    /** Old ids where a line has one; a new line's is made from its words. */
    private List<Object> named() {
        String[] ids = new String[lines.length];
        Set<String> used = new HashSet<>();
        for (int i = 0; i < lines.length; i++) {
            Map<String, Object> o = at[i] == NONE ? null : Json.map(old.get(at[i]));
            if (o != null && o.get("id") instanceof String id && !id.isEmpty()) used.add(ids[i] = id);
        }
        List<Object> out = new ArrayList<>();
        for (int i = 0; i < lines.length; i++) {
            for (int n = 0; ids[i] == null; n++) {
                String id = made(n == 0 ? lines[i] : lines[i] + "#" + n);
                if (used.add(id)) ids[i] = id;
            }
            Map<String, Object> p = new LinkedHashMap<>();
            p.put("id", ids[i]);
            p.put("t", lines[i]);
            out.add(p);
        }
        return out;
    }

    private static String made(String words) {
        int h = 5381;
        for (int i = 0; i < words.length(); i++) h = h * 33 + words.charAt(i);
        return "p" + Integer.toUnsignedString(h, 36);
    }

    /** How many of the words of both are in each: 1 the same words, 0 none. */
    private static double likeness(String a, String b) {
        Set<String> one = wordsOf(a), other = wordsOf(b), all = new HashSet<>(one);
        all.addAll(other);
        one.retainAll(other);
        return all.isEmpty() ? 0 : (double) one.size() / all.size();
    }

    private static Set<String> wordsOf(String s) {
        Set<String> out = new HashSet<>();
        Matcher m = WORD.matcher(s.toLowerCase(Locale.ROOT));
        while (m.find()) out.add(m.group());
        return out;
    }
}
