package scriptorium.restore.service;

import scriptorium.fields.DetailFields;
import scriptorium.fields.MetaFields;
import scriptorium.fields.StoryFields;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import java.nio.file.Path;

import scriptorium.store.dao.BackupReadDao;
import scriptorium.util.Json;

/**
 * The backups Restore offers, newest first. The date is the one in the name (data-&lt;yyyyMMdd-HHmmss&gt;…), never when the file
 * was last changed, since a copy keeps its files' times. Left out: a name with no date, a backup that is or holds a shortcut,
 * one that is damaged, and one in a format the app can't open (a folder copy that isn't layout 4, a whole-story file that
 * isn't a whole story of version 3 or 4, as the story page opens).
 */
final class BackupList {
    private static final DateTimeFormatter NAME = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss");
    private static final Pattern MARKS = Pattern.compile("\u27E6[^\u27E7]*\u27E7");
    private final BackupReadDao reads;

    BackupList(BackupReadDao reads) { this.reads = reads; }

    List<Map<String, Object>> of(Path story) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (reads.folderIsLink(story)) return out;
        for (String n : reads.names(story)) {
            Map<String, Object> m = line(story, n);
            if (m != null) out.add(m);
        }
        out.sort(Comparator.comparing((Map<String, Object> m) -> (String) m.get("date")).thenComparing(m -> (String) m.get("name")).reversed());
        return out;
    }

    /** The one backup of that name, when the list offers it, else null (without reading all the others: a restore holds the save turn meanwhile). */
    Map<String, Object> one(Path story, String name) {
        return reads.folderIsLink(story) || !reads.names(story).contains(name) ? null : line(story, name);
    }

    /** One backup as the list shows it, or null when it is left out. */
    private Map<String, Object> line(Path story, String n) {
        LocalDateTime when = dateIn(n);
        if (when == null || reads.holdsLink(story, n)) return null;
        Map<String, Object> b = reads.isFolderCopy(story, n) ? folderCopy(story, n) : n.endsWith(".json") && reads.isFile(story, n) ? wholeFile(story, n) : null;
        if (b == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("name", n);
        m.put("date", when.toString());
        m.putAll(b);
        m.put("beforeRestore", n.contains("-before-restore"));
        return m;
    }

    /** The date and time in a backup's name, or null when it has none. */
    static LocalDateTime dateIn(String name) {
        if (name.length() < 20 || !name.startsWith("data-")) return null;
        try {
            return LocalDateTime.parse(name.substring(5, 20), NAME);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    /** A copy of a story kept in pieces: data.json says layout 4, and every story file in it can be read. */
    private Map<String, Object> folderCopy(Path story, String n) {
        Map<String, Object> data = reads.json(story, n, "data.json");
        Map<String, Object> meta = data == null ? null : Json.map(data.get(StoryFields.META));
        if (meta == null || !Long.valueOf(4).equals(meta.get(MetaFields.LAYOUT))) return null;
        long words = 0;
        for (String dir : reads.pieceDirs()) {
            for (String rel : reads.pieces(story, n, dir)) {
                Map<String, Object> o = reads.json(story, n, rel);
                if (o == null) return null;   // damaged
                if (dir.equals("entries")) words += sceneWords(o);
            }
        }
        Map<String, Object> chapters = reads.json(story, n, "index/chapters.json"), cast = reads.json(story, n, "index/cast.json");
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("kind", "folder");
        m.put("chapters", (long) (chapters == null ? 0 : Json.listOrEmpty(chapters.get(StoryFields.MOMENTS)).size()));
        m.put("characters", (long) (cast == null ? 0 : Json.listOrEmpty(cast.get(StoryFields.ENTITIES)).size()));
        m.put("words", words);
        return m;
    }

    /** One entries/ file's scenes, as the page counted them when it saved ("words" on each scene). */
    private static long sceneWords(Map<String, Object> entry) {
        long w = 0;
        Map<String, Object> scenes = Json.map(entry.get(DetailFields.SCENES));
        for (Object lst : scenes == null ? List.of() : scenes.values()) {
            for (Object so : Json.listOrEmpty(lst)) {
                Map<String, Object> sc = Json.map(so);
                if (sc != null && sc.get("words") instanceof Long) w += (Long) sc.get("words");
            }
        }
        return w;
    }

    /** One whole-story file: version 3 or 4 (what the story page opens), with its lists, and no layout mark (a layout's index alone is not a whole story). */
    private Map<String, Object> wholeFile(Path story, String n) {
        byte[] b = reads.wholeBytes(story, n);
        Map<String, Object> o = b == null ? null : Json.object(new String(b, StandardCharsets.UTF_8));
        if (o == null || !(Long.valueOf(3).equals(o.get("version")) || Long.valueOf(4).equals(o.get("version")))) return null;
        for (String k : List.of(StoryFields.MOMENTS, StoryFields.ENTITIES, StoryFields.PLACES, StoryFields.WEAPONS)) if (Json.list(o.get(k)) == null) return null;
        Map<String, Object> meta = Json.map(o.get(StoryFields.META));
        if (meta != null && meta.containsKey(MetaFields.LAYOUT)) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("kind", "file");
        m.put("chapters", (long) Json.list(o.get(StoryFields.MOMENTS)).size());
        m.put("characters", (long) Json.list(o.get(StoryFields.ENTITIES)).size());
        m.put("words", textWords(o));
        return m;
    }

    /** Words in every scene's text, as the stories screen counts them (⟦…⟧ marks left out). */
    static long textWords(Map<String, Object> o) {
        long w = 0;
        Map<String, Object> det = Json.map(o.get(StoryFields.DETAILS));
        for (Object ev : det == null ? List.of() : det.values()) {
            Map<String, Object> e = Json.map(ev), scenes = e == null ? null : Json.map(e.get(DetailFields.SCENES));
            for (Object lst : scenes == null ? List.of() : scenes.values()) {
                for (Object so : Json.listOrEmpty(lst)) {
                    Map<String, Object> sc = Json.map(so);
                    String t = sc == null ? null : Json.str(sc.get("text"));
                    if (t == null) continue;
                    String clean = MARKS.matcher(t).replaceAll("").strip();
                    if (!clean.isEmpty()) w += clean.split("\\s+").length;
                }
            }
        }
        return w;
    }
}
