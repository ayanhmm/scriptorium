package scriptorium.draft.service;

import scriptorium.fields.StoryFields;
import scriptorium.config.StorageRules;
import scriptorium.draft.api.Drafts;
import scriptorium.http.Reply;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.restore.api.Restores;
import scriptorium.saving.api.Saving;
import scriptorium.store.dao.DraftDao;
import scriptorium.story.check.StoryCheck;
import scriptorium.util.Ids;
import scriptorium.util.Js;
import scriptorium.util.Json;
import scriptorium.util.Times;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/** The drafts, each written down as it changes, so a restart loses nothing. */
public final class DraftService implements Drafts {
    private static final Pattern ID = Pattern.compile("[0-9a-f]{12,40}");
    private static final Reply NONE = Reply.error(404, "No such draft.");

    private final Stories stories;
    private final StoryFiles files;
    private final StorageRules rules;
    private final Restores restores;
    private final DraftDao dao;
    private final DraftSave saves;
    private final Edits edits;
    private final Map<String, Draft> open = new ConcurrentHashMap<>();

    public DraftService(Stories stories, StoryFiles files, StorageRules rules, Restores restores, Saving saving, DraftDao dao, StoryCheck check) {
        this.stories = stories;
        this.files = files;
        this.rules = rules;
        this.restores = restores;
        this.dao = dao;
        this.saves = new DraftSave(files, saving, check, restores);
        this.edits = new Edits(files, saving, check);
    }

    @Override
    public List<Map<String, Object>> unsaved(String folder) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String id : dao.ids(folder)) {
            Draft d = draft(folder, id);
            if (d == null || !ofThisStory(folder, d)) continue;
            synchronized (d) {
                if (d.changes().isEmpty()) continue;
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", id);
                m.put("by", d.about.get("by"));
                m.put("at", d.about.get("at"));
                m.put("files", d.changes().size());
                out.add(m);
            }
        }
        return out;
    }

    /** Drafts with nothing unsaved in them are only Undo steps of windows closed since: tidied away here, once they are a day old. */
    @Override
    public Reply open(String folder, Object by, Object restored) {
        String id = Ids.hex(8);
        Map<String, Object> about = new LinkedHashMap<>(), line = new LinkedHashMap<>();
        about.put("by", by instanceof String s ? Js.cut(s, 60) : "");
        about.put("story", storyId(folder));
        about.put("restored", restored instanceof String s ? s : restores.mark(stories.path(folder)));
        line.put("op", "open");
        line.put("about", about);
        Draft d = new Draft();
        try {
            tidy(folder);
            keep(folder, id, d, line);
        } catch (IOException e) {
            return Reply.error(500, "The draft could not be kept (" + e.getMessage() + ").");
        }
        open.put(folder + "/" + id, d);
        return Reply.ok(told(id, d));
    }

    @Override
    public Reply state(String folder, String id) {
        Draft d = draft(folder, id);
        if (d == null || !ofThisStory(folder, d)) return NONE;
        synchronized (d) {
            Map<String, Object> m = told(id, d);
            Map<String, Object> bases = new LinkedHashMap<>();
            d.changes().keySet().forEach(p -> bases.put(p, d.base(p)));
            m.put("files", d.changes());
            m.put("bases", bases);
            m.put("steps", d.steps());
            m.put("built", d.bases());
            m.put("stale", d.bases().keySet().stream().filter(p -> !Objects.equals(d.base(p), Plain.text(p, Json.object(files.piece(stories.path(folder), p))))).toList());   // changed on disk since: a save merges them
            return Reply.ok(m);
        }
    }

    @Override
    public Reply ask(String folder, String id, String what, Map<String, Object> request) {
        Draft d = draft(folder, id);
        if (d == null) return NONE;
        synchronized (d) {
            try {
                return switch (what) {
                    case "step" -> step(folder, id, d, request);
                    case "all" -> afresh(folder, id, d, request);
                    case "undo", "redo" -> back(folder, id, d, what);
                    case "save" -> save(folder, id, d, request);
                    case "discard" -> discard(folder, id);
                    case "take" -> take(folder, id, d);
                    default -> Reply.error(404, "Not found.");
                };
            } catch (IOException e) {
                return Reply.error(500, "The draft could not be kept (" + e.getMessage() + ").");
            }
        }
    }

    @Override
    public Reply edit(String folder, String id, String method, List<String> at, Map<String, Object> fields) {
        Draft d = draft(folder, id);
        if (d == null) return NONE;
        synchronized (d) {
            try {
                Edits.Edited e = edits.edit(folder, stories.path(folder), d, method, at, fields);
                if (e.refused() != null) return e.refused();
                keep(folder, id, d, stepLine(e.files(), e.bases()));
                Map<String, Object> m = told(id, d);
                m.put("id", e.id());
                m.put("draft", id);
                return Reply.ok(m);
            } catch (DiskStory.Refused e) {
                return Reply.error(400, e.getMessage());
            } catch (IOException e) {
                return Reply.error(500, "The draft could not be kept (" + e.getMessage() + ").");
            }
        }
    }

    /** files: {path: text, or null when taken away}; bases: what each file the draft doesn't know yet (or knows as it was before a merge) is on disk, as the page read it. */
    private Reply step(String folder, String id, Draft d, Map<String, Object> request) throws IOException {
        Map<String, Object> f = Json.map(request.get("files")), b = Json.map(request.get("bases"));
        Map<String, String> changed = new LinkedHashMap<>(), bases = new LinkedHashMap<>();
        if (f == null || !read(f, changed) || (b != null && !read(b, bases))) return Reply.error(400, "That is not a story file.");
        for (String p : List.copyOf(changed.keySet())) {   // the texts of something taken away, which the page may never have read, go with it, and come back with Undo
            if (changed.get(p) != null || !p.startsWith("entries/")) continue;
            for (String part : List.of("bodies/", "snaps/")) {
                String path = part + p.substring(8), text = changed.containsKey(path) || d.touched(path) ? null : Plain.text(path, Json.object(files.piece(stories.path(folder), path)));
                if (text == null) continue;
                bases.put(path, text);
                changed.put(path, null);
            }
        }
        keep(folder, id, d, stepLine(changed, bases));
        return Reply.ok(told(id, d));
    }

    /** {steps, now, bases}: the whole draft as the page has it, after a save or a merge. Its log begins again, so it never grows without end. */
    private Reply afresh(String folder, String id, Draft d, Map<String, Object> request) throws IOException {
        Map<String, Object> line = new LinkedHashMap<>(), b = Json.map(request.get("bases"));
        Map<String, String> bases = new LinkedHashMap<>();
        List<Object> steps = new ArrayList<>();
        if (b == null || !read(b, bases)) return Reply.error(400, "That is not a story file.");
        for (Object files : Json.listOrEmpty(request.get("steps"))) {
            Map<String, String> one = new LinkedHashMap<>();
            if (Json.map(files) == null || !read(Json.map(files), one)) return Reply.error(400, "That is not a story file.");
            steps.add(one);
        }
        line.put("op", "all");
        line.put("bases", bases);
        line.put("steps", steps);
        line.put("now", request.get("now"));
        line.put("at", Times.isoNow());
        String text = Json.write(line, false);
        dao.replace(folder, id, List.of(Json.write(opened(d), false), text));
        d.apply(Json.object(text));
        return Reply.ok(told(id, d));
    }

    private boolean read(Map<String, Object> from, Map<String, String> to) {
        for (Map.Entry<String, Object> e : from.entrySet()) {
            Map<String, Object> o = e.getValue() instanceof String t ? Json.object(t) : null;
            if (!rules.isPiece(e.getKey()) || (e.getValue() != null && o == null)) return false;
            to.put(e.getKey(), Plain.text(e.getKey(), o));
        }
        return true;
    }

    /** Answers the files that are different now. */
    private Reply back(String folder, String id, Draft d, String what) throws IOException {
        Map<String, String> was = new LinkedHashMap<>(d.now());
        if (what.equals("undo") ? d.undos() > 0 : d.redos() > 0) keep(folder, id, d, new LinkedHashMap<>(Map.of("op", what)));
        Map<String, Object> m = told(id, d);
        m.put("files", Plain.between(was, d.now()));
        return Reply.ok(m);
    }

    private Reply save(String folder, String id, Draft d, Map<String, Object> request) throws IOException {
        DraftSave.Outcome o = saves.save(folder, stories.path(folder), d, request);
        if (o.saved() != null) keep(folder, id, d, o.saved());
        Map<String, Object> m = new LinkedHashMap<>(told(id, d));
        m.putAll(o.reply());
        return Reply.ok(m);
    }

    private Reply discard(String folder, String id) throws IOException {
        dao.delete(folder, id);
        open.remove(folder + "/" + id);
        return Reply.ok(Map.of("ok", true));
    }

    /** For a tab that takes over a closed one's edits: the same draft under a new id. A tab that still had the old one is told it is gone, and sends its edits again as its own. */
    private Reply take(String folder, String id, Draft d) throws IOException {
        if (!ofThisStory(folder, d)) return NONE;
        String now = Ids.hex(8);
        dao.replace(folder, now, dao.lines(folder, id));
        discard(folder, id);
        return Reply.ok(told(now, d));
    }

    private static Map<String, Object> stepLine(Map<String, String> files, Map<String, String> bases) {
        Map<String, Object> line = new LinkedHashMap<>();
        line.put("op", "step");
        line.put("files", files);
        line.put("bases", bases);
        return line;
    }

    /** Written down first, then done. */
    private void keep(String folder, String id, Draft d, Map<String, Object> line) throws IOException {
        line.put("at", Times.isoNow());
        dao.add(folder, id, Json.write(line, false));
        d.apply(Json.object(Json.write(line, false)));
    }

    private static Map<String, Object> opened(Draft d) {
        Map<String, Object> line = new LinkedHashMap<>();
        line.put("op", "open");
        line.put("about", d.about);
        return line;
    }

    private static Map<String, Object> told(String id, Draft d) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ok", true);
        m.put("id", id);
        m.put("unsaved", d.changes().size());
        m.put("undo", d.undos());
        m.put("redo", d.redos());
        return m;
    }

    private Draft draft(String folder, String id) {
        if (id == null || !ID.matcher(id).matches()) return null;
        return open.computeIfAbsent(folder + "/" + id, k -> {
            List<String> lines = dao.lines(folder, id);
            if (lines.isEmpty()) return null;
            Draft d = new Draft();
            for (String l : lines) if (Json.object(l) != null) d.apply(Json.object(l));   // (a last line cut short is left out)
            return d;
        });
    }

    /** Not of another story that had the same folder before, and not from before a restore. */
    private boolean ofThisStory(String folder, Draft d) {
        Object was = d.about.get("story"), now = storyId(folder);
        return ("".equals(was) || "".equals(now) || now.equals(was)) && restores.mark(stories.path(folder)).equals(d.about.get("restored"));
    }

    private String storyId(String folder) {
        Map<String, Object> data = Json.object(files.piece(stories.path(folder), "data.json")), meta = data == null ? null : Json.map(data.get(StoryFields.META));
        return meta != null && meta.get("id") instanceof String s ? s : "";
    }

    private void tidy(String folder) throws IOException {
        String yesterday = Times.isoDaysAgo(1);
        for (String id : dao.ids(folder)) {
            Draft d = draft(folder, id);
            boolean old = d == null || String.valueOf(d.about.get("at")).compareTo(yesterday) < 0;
            if (old && (d == null || d.changes().isEmpty() || !ofThisStory(folder, d))) discard(folder, id);
        }
    }
}
