package scriptorium.draft.service;

import scriptorium.story.pieces.Merge;
import scriptorium.util.Json;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * One draft: for every file it touched, what it was built on and what it is at each step. It changes only by {@link #apply},
 * and what is applied is kept on disk line by line, so reading the lines again gives the same draft.
 */
final class Draft {
    private static final int MOST_STEPS = 100;
    private static final long MOST_TEXT = 24_000_000;

    /** Who began it, when it last changed, which story this is (its hidden id) and its last restore: as it was opened. */
    final Map<String, Object> about = new LinkedHashMap<>();
    private final Map<String, String> base = new LinkedHashMap<>();
    private final List<Map<String, String>> steps = new ArrayList<>(List.of(new LinkedHashMap<>()));
    private int at;
    private boolean backedUp;

    /** One line: open, step, undo, redo, all or saved. */
    void apply(Map<String, Object> line) {
        switch (String.valueOf(line.get("op"))) {
            case "open" -> about.putAll(Json.map(line.get("about")));
            case "step" -> step(texts(line.get("files")), texts(line.get("bases")));
            case "undo" -> { if (at > 0) at--; }
            case "redo" -> { if (at < steps.size() - 1) at++; }
            case "all" -> all(Json.listOrEmpty(line.get("steps")), line.get("now") instanceof Long n ? n.intValue() : 0, texts(line.get("bases")));
            case "saved" -> saved(texts(line.get("theirs")), texts(line.get("now")));
            default -> { }   // (a line from a later version)
        }
        if (line.get("at") != null) about.put("at", line.get("at"));
    }

    private void step(Map<String, String> files, Map<String, String> bases) {
        bases.forEach(this::builtOn);
        files.keySet().forEach(p -> { if (!base.containsKey(p)) builtOn(p, null); });
        Map<String, String> next = new LinkedHashMap<>(now());
        next.putAll(files);
        if (next.equals(now())) return;
        while (steps.size() > at + 1) steps.remove(steps.size() - 1);
        steps.add(next);
        at++;
        while (steps.size() > MOST_STEPS || (steps.size() > 2 && size() > MOST_TEXT)) {
            steps.remove(0);
            at--;
        }
    }

    /** Everything afresh, as the page has it (after a merge the page did): the first step's files whole, then what each next one changed. */
    private void all(List<Object> all, int now, Map<String, String> bases) {
        base.clear();
        base.putAll(bases);
        steps.clear();
        Map<String, String> last = new LinkedHashMap<>(bases);
        for (Object files : all) {
            last = new LinkedHashMap<>(last);
            last.putAll(texts(files));
            steps.add(last);
        }
        if (steps.isEmpty()) steps.add(last);
        at = Math.max(0, Math.min(now, steps.size() - 1));
    }

    /** The same, to give a page that opens: every touched file at the first step, then what each next step changed. */
    List<Map<String, String>> steps() {
        List<Map<String, String>> out = new ArrayList<>(List.of(steps.get(0)));
        for (int i = 1; i < steps.size(); i++) out.add(Plain.between(steps.get(i - 1), steps.get(i)));
        return out;
    }

    /** What every touched file was built on. */
    Map<String, String> bases() { return base; }

    /** What a file was on disk when it was read. When someone else has changed it since, their change goes into every step, so Undo takes back only this writer's own. */
    private void builtOn(String path, String text) {
        if (!base.containsKey(path)) {
            for (Map<String, String> s : steps) s.put(path, text);
        } else if (!Objects.equals(base.get(path), text)) {
            Map<String, Object> was = Json.object(base.get(path)), theirs = Json.object(text);
            for (Map<String, String> s : steps) s.put(path, Plain.text(path, Merge.of(path, was, theirs, Json.object(s.get(path)), "").merged()));
        }
        base.put(path, text);
    }

    private void saved(Map<String, String> theirs, Map<String, String> now) {
        theirs.forEach(this::builtOn);
        now.forEach((p, t) -> {
            if (!base.containsKey(p)) builtOn(p, t);
            now().put(p, t);
            base.put(p, t);
        });
        backedUp = true;
    }

    /** How much its steps hold: each step's own changes (the rest is shared). */
    private long size() {
        long n = 0;
        for (int i = 1; i < steps.size(); i++) {
            for (Map.Entry<String, String> e : steps.get(i).entrySet()) if (e.getValue() != null && !e.getValue().equals(steps.get(i - 1).get(e.getKey()))) n += e.getValue().length();
        }
        return n;
    }

    /** Every file it touched, as it is now (null: taken away). */
    Map<String, String> now() { return steps.get(at); }

    /** The files that are not as they were on disk. */
    Map<String, String> changes() {
        Map<String, String> out = new LinkedHashMap<>();
        now().forEach((p, t) -> { if (!Objects.equals(t, base.get(p))) out.put(p, t); });
        return out;
    }

    /** What a touched file was built on; null when there was none. */
    String base(String path) { return base.get(path); }

    boolean touched(String path) { return base.containsKey(path); }

    int undos() { return at; }

    int redos() { return steps.size() - 1 - at; }

    /** Has it saved once? (The first save of a sitting keeps a backup.) */
    boolean backedUp() { return backedUp; }

    static Map<String, String> texts(Object v) {
        Map<String, String> out = new LinkedHashMap<>();
        if (Json.map(v) != null) Json.map(v).forEach((p, t) -> out.put(p, t instanceof String s ? s : null));
        return out;
    }
}
