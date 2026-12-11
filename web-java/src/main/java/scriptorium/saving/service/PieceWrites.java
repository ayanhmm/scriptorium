package scriptorium.saving.service;

import scriptorium.config.StorageRules;
import scriptorium.history.api.History;
import scriptorium.store.dao.PieceDao;
import scriptorium.util.Fingerprints;
import scriptorium.util.Json;
import scriptorium.util.Replies;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** Writing and removing one file of a story, never over a change the page hasn't seen. */
public final class PieceWrites {
    private final StorageRules rules;
    private final History history;
    private final PieceDao pieces;

    public PieceWrites(StorageRules rules, History history, PieceDao pieces) {
        this.rules = rules;
        this.history = history;
        this.pieces = pieces;
    }

    Map<String, Object> write(Path story, Map<String, Object> m) throws IOException {
        Object p = m.get("path"), t = m.get("text");
        Map<String, Object> o = t instanceof String && ((String) t).getBytes(StandardCharsets.UTF_8).length <= rules.maxFileSize ? Json.object((String) t) : null;   // (bytes, as the Mac app counts)
        if (!rules.isPiece(p) || o == null || ("data.json".equals(p) && !(o.get("version") instanceof Long && (Long) o.get("version") >= 3))) return Replies.no("error", "That is not a story file.");
        String rel = (String) p;
        boolean fresh = Json.truthy(m.get("fresh"));
        if (!fresh && m.containsKey("base") && !Objects.equals(pieces.stamp(story, rel), m.get("base"))) return Replies.no("conflict", true);
        byte[] cur = pieces.read(story, rel);
        String curFp = cur == null ? null : Fingerprints.of(cur);
        if (!fresh && m.containsKey("parent") && !Objects.equals(curFp, m.get("parent"))) return Replies.no("conflict", true);   // its words changed since it was read, even if its time stamp did not say so
        pieces.makeFolderFor(story, rel);
        if (!fresh && cur != null) history.keepUnlogged(story, rel, cur);
        byte[] data = ((String) t).getBytes(StandardCharsets.UTF_8);
        pieces.write(story, rel, data);
        String fp = Fingerprints.of(data);
        history.log(story, rel, data, fp, builtOn(m, curFp));
        Map<String, Object> r = Replies.ok();
        r.put("stamp", pieces.stamp(story, rel));
        r.put("fp", fp);
        r.put("lost", history.lostSaves(story, rel, data));
        return r;
    }

    /** The versions a write was built on. One that doesn't say was built on what was there. */
    private List<String> builtOn(Map<String, Object> m, String curFp) {
        List<Object> all = new ArrayList<>();
        all.add(m.containsKey("parent") ? m.get("parent") : curFp);
        if (Json.list(m.get("merged")) != null) all.addAll(Json.list(m.get("merged")));
        List<String> parents = new ArrayList<>();
        for (Object x : all) if (x instanceof String && rules.fingerprint.matcher((String) x).matches()) parents.add((String) x);
        return parents;
    }

    Map<String, Object> remove(Path story, Map<String, Object> m) throws IOException {
        Object p = m.get("path");
        if (!rules.isPiece(p)) return Replies.no("error", "No such file.");
        String rel = (String) p;
        if (m.containsKey("base") && !Objects.equals(pieces.stamp(story, rel), m.get("base"))) return Replies.no("conflict", true);
        byte[] cur = pieces.read(story, rel);
        if (m.containsKey("parent") && m.get("parent") != null && (cur == null || !Fingerprints.of(cur).equals(m.get("parent")))) return Replies.no("conflict", true);
        if (cur != null) {
            byte[] tomb = rules.removedMark.getBytes(StandardCharsets.UTF_8);
            history.log(story, rel, tomb, history.tombFingerprint(), List.of(history.keepUnlogged(story, rel, cur)));
        }
        try {
            pieces.delete(story, rel);
        } catch (IOException ignored) {
            // (said below)
        }
        if (pieces.exists(story, rel)) return Replies.no("error", "The file " + rel + " could not be removed.");   // never "gone" while it is still there
        return Replies.ok();
    }
}
