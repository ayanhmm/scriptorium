package scriptorium.draft.service;

import scriptorium.library.api.StoryFiles;
import scriptorium.saving.api.Saving;
import scriptorium.story.check.StoryCheck;
import scriptorium.util.Fingerprints;
import scriptorium.util.Js;
import scriptorium.util.Json;
import scriptorium.util.Replies;
import scriptorium.util.Times;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * Saves a draft: the story is read again, someone else's changes are merged in, and only the files that changed are written, in the
 * save's turn and by its rules (saving/). What both changed differently is asked, and nothing is written until it is settled.
 */
final class DraftSave {
    private static final int TRIES = 6;

    private final StoryFiles files;
    private final Saving saving;
    private final StoryCheck check;

    DraftSave(StoryFiles files, Saving saving, StoryCheck check) {
        this.files = files;
        this.saving = saving;
        this.check = check;
    }

    /** What the page is told; saved is the line for the draft's log, null when nothing was saved. */
    record Outcome(Map<String, Object> reply, Map<String, Object> saved) {}

    Outcome save(String folder, Path story, Draft draft, Map<String, Object> request) {
        try {
            for (int i = 0; i < TRIES; i++) {
                DiskStory disk = new DiskStory(folder, story, files, saving, check);
                Combined all = new Combined(disk, draft, check);
                if (!all.undecided.isEmpty()) return new Outcome(Replies.no("conflicts", conflicts(disk, all)), null);
                Outcome done = new Writing(folder, disk, all, draft, request).run();
                if (done != null) return done;   // (null: someone else saved in between, so it starts again from what is there now)
            }
            return new Outcome(Replies.no("error", "someone else keeps saving this story; press Save again in a moment"), null);
        } catch (DiskStory.Refused e) {
            return new Outcome(Replies.no("error", e.getMessage()), null);
        }
    }

    /** Someone else's files as they are, for the merge window. */
    private static Map<String, Object> conflicts(DiskStory disk, Combined all) {
        Map<String, Object> out = new LinkedHashMap<>();
        all.theirs.forEach((p, plain) -> {
            Map<String, Object> c = new LinkedHashMap<>();
            String text = plain == null ? null : disk.raw.getOrDefault(p, plain);
            c.put("text", text);
            c.put("stamp", disk.stamps.get(p));
            c.put("fp", text == null ? null : Fingerprints.of(text));
            out.put(p, c);
        });
        return out;
    }

    /** One try. */
    private final class Writing {
        private final String folder;
        private final DiskStory disk;
        private final Combined all;
        private final Draft draft;
        private final Map<String, Object> request, merged;
        private final String by;
        private final List<String> writes, removes;
        private final Map<String, Object> written = new LinkedHashMap<>();
        private final List<Object> lost = new ArrayList<>();
        private Object lock;

        Writing(String folder, DiskStory disk, Combined all, Draft draft, Map<String, Object> request) {
            this.folder = folder;
            this.disk = disk;
            this.all = all;
            this.draft = draft;
            this.request = request;
            this.merged = Json.map(request.get("merged")) == null ? Map.of() : Json.map(request.get("merged"));
            this.by = request.get("by") instanceof String s && !s.isBlank() ? Js.cut(s, 60) : "Someone";
            List<Object> force = Json.listOrEmpty(request.get("force"));
            this.writes = new ArrayList<>(all.texts.keySet().stream().filter(p -> !disk.split || force.contains(p) || !all.texts.get(p).equals(disk.pieces.containsKey(p) ? Js.file(disk.pieces.get(p)) : null)).toList());
            this.writes.sort((a, b) -> Boolean.compare(a.equals("data.json"), b.equals("data.json")));   // data.json last
            this.removes = disk.gone(all.texts.keySet());
        }

        Outcome run() {
            Map<String, String> small = new TreeMap<>();
            writes.forEach(p -> small.put(p.toLowerCase(java.util.Locale.ROOT), p));
            // a new name that differs only in capitals: on most disks the old and the new file are one, so the old one goes first
            Set<String> first = removes.stream().filter(p -> small.containsKey(p.toLowerCase(java.util.Locale.ROOT))).collect(Collectors.toSet());
            Set<String> twins = first.stream().map(p -> small.get(p.toLowerCase(java.util.Locale.ROOT))).collect(Collectors.toSet());
            Map<String, Object> begun = saving.call(folder, begin(twins));
            if (begun.containsKey("conflicts")) return null;
            if (!Boolean.TRUE.equals(begun.get("ok"))) return new Outcome(begun, null);   // (someone is saving, or it was restored since, or an error)
            lock = begun.get("lock");
            boolean over = false;
            try {
                List<Map<String, Object>> steps = new ArrayList<>();
                removes.stream().filter(first::contains).forEach(p -> steps.add(remove(p)));
                writes.forEach(p -> steps.add(write(p)));
                removes.stream().filter(p -> !first.contains(p)).forEach(p -> steps.add(steps.size() - (writes.contains("data.json") ? 1 : 0), remove(p)));
                for (Map<String, Object> m : steps) {
                    Map<String, Object> r = saving.call(folder, m);
                    if (Boolean.TRUE.equals(r.get("conflict")) || Boolean.TRUE.equals(r.get("lockLost"))) return null;
                    if (!Boolean.TRUE.equals(r.get("ok"))) return new Outcome(Replies.no("error", r.getOrDefault("error", "a file could not be written")), null);
                    note(m, r);
                }
                Map<String, Object> end = saving.call(folder, Map.of("op", "end", "card", Map.of("title", all.title, "chapters", (long) all.chapters), "writer", by, "lock", lock));
                over = true;
                return Boolean.TRUE.equals(end.get("ok")) ? done(end, begun) : new Outcome(end, null);
            } finally {
                if (!over) saving.call(folder, Map.of("op", "unlock", "lock", lock));
            }
        }

        private Map<String, Object> begin(Set<String> twins) {
            Map<String, Object> m = new LinkedHashMap<>(), bases = new LinkedHashMap<>();
            List<Object> paths = new ArrayList<>();
            for (List<String> l : List.of(writes, removes)) for (String p : l) if (!twins.contains(p)) paths.add(p);
            paths.forEach(p -> bases.put((String) p, disk.stamps.get(p)));
            m.put("op", "begin");
            m.put("paths", paths);
            m.put("bases", bases);
            m.put("fresh", !disk.split);
            m.put("backup", disk.split && (!draft.backedUp() || Json.truthy(request.get("backup"))));
            m.put("writer", by);
            m.put("restored", draft.about.getOrDefault("restored", ""));
            return m;
        }

        private Map<String, Object> write(String path) {
            Map<String, Object> file = new LinkedHashMap<>(all.pieces.get(path)), m = step("write", path);
            String fp = disk.raw.get(path) == null ? null : Fingerprints.of(disk.raw.get(path));
            List<Object> broughtBack = Json.listOrEmpty(merged.get(path)).stream().limit(4).toList();
            file.put("_by", by);
            file.put("_at", Times.isoNow());
            if (fp != null) file.put("_parent", fp);
            if (!broughtBack.isEmpty()) file.put("_merged", broughtBack);
            m.put("text", Js.file(file));
            m.put("fresh", !disk.split);
            if (!broughtBack.isEmpty()) m.put("merged", broughtBack);
            if (disk.split) {
                m.put("base", disk.stamps.get(path));
                m.put("parent", fp);
            }
            return m;
        }

        private Map<String, Object> remove(String path) {
            Map<String, Object> m = step("remove", path);
            m.put("base", disk.stamps.get(path));
            m.put("parent", Fingerprints.of(disk.raw.get(path)));
            return m;
        }

        private Map<String, Object> step(String op, String path) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("op", op);
            m.put("path", path);
            m.put("lock", lock);
            return m;
        }

        private void note(Map<String, Object> asked, Map<String, Object> r) {
            Map<String, Object> f = new LinkedHashMap<>();
            f.put("fp", r.get("fp"));
            f.put("stamp", r.get("stamp"));
            written.put((String) asked.get("path"), asked.get("op").equals("write") ? f : null);
            lost.addAll(Json.listOrEmpty(r.get("lost")));
        }

        private Outcome done(Map<String, Object> end, Map<String, Object> begun) {
            Map<String, Object> reply = Replies.ok(), changed = new LinkedHashMap<>(), now = new LinkedHashMap<>(), line = new LinkedHashMap<>();
            Map<String, String> plain = Plain.texts(all.pieces);
            draft.now().forEach((p, t) -> {
                now.put(p, plain.get(p));
                if (!Objects.equals(plain.get(p), t)) changed.put(p, all.texts.get(p));   // (merged, or tidied)
            });
            written.forEach((p, f) -> { if (!draft.touched(p)) changed.put(p, all.texts.get(p)); });
            line.put("op", "saved");
            line.put("theirs", all.theirs);
            line.put("now", now);
            reply.put("time", end.get("time"));
            reply.put("files", written);
            reply.put("changed", changed);
            reply.put("from", new ArrayList<>(all.by));
            reply.put("lost", lost);
            reply.put("backedUp", begun.get("backedUp"));
            return new Outcome(reply, line);
        }
    }
}
