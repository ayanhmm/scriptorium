package scriptorium.saving.service;

import scriptorium.config.StorageRules;
import scriptorium.history.api.Backups;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.restore.api.Restores;
import scriptorium.store.dao.PieceDao;
import scriptorium.turns.api.Turn;
import scriptorium.turns.api.Turns;
import scriptorium.util.Json;
import scriptorium.util.Replies;
import scriptorium.util.Times;

import java.io.IOException;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** The start and end of one save. */
public final class SaveTurn {
    static final String RESTORED_SINCE = "This story was restored to an earlier version after you opened it, so nothing was saved: saving now would overwrite the restored story. To keep your changes, use File \u25B8 Export a Copy, then reload the page.";
    private final StorageRules rules;
    private final Stories stories;
    private final StoryFiles files;
    private final Turns turns;
    private final Backups backups;
    private final PieceDao pieces;
    private final Restores restores;

    public SaveTurn(StorageRules rules, Stories stories, StoryFiles files, Turns turns, Backups backups, PieceDao pieces, Restores restores) {
        this.rules = rules;
        this.stories = stories;
        this.files = files;
        this.turns = turns;
        this.backups = backups;
        this.pieces = pieces;
        this.restores = restores;
    }

    Map<String, Object> begin(Path story, Map<String, Object> m) throws IOException {
        List<Object> paths = m.get("paths") == null ? List.of() : Json.list(m.get("paths"));   // (null when "paths" isn't a list: refused below)
        Map<String, Object> bases = m.get("bases") == null ? Map.of() : Json.map(m.get("bases"));
        if (paths == null || bases == null || !paths.stream().allMatch(rules::isPiece)) return Replies.no("error", "That is not a story file.");
        String refused = files.refusal(story);
        if (refused != null) return Replies.no("error", refused);
        Turn turn = turns.take(story, m.get("writer"));
        if (!turn.taken()) return Replies.no("busy", turn.busy());
        try {
            if (!restores.mark(story).equals(m.get("restored") instanceof String ? m.get("restored") : "")) {   // the story was restored since this page opened it: its save would overwrite or mix in the old story
                turns.drop(story, turn.token());
                Map<String, Object> r = Replies.no("error", RESTORED_SINCE);
                r.put("restored", true);
                return r;
            }
            return prepare(story, m, paths, bases, turn.token());
        } catch (IOException | RuntimeException e) {
            turns.drop(story, turn.token());   // the turn is let go whatever went wrong
            throw e;
        }
    }

    /** The rest of begin, once this save holds the story's turn (its caller lets the turn go if anything here fails). */
    private Map<String, Object> prepare(Path story, Map<String, Object> m, List<Object> paths, Map<String, Object> bases, String token) throws IOException {
        boolean fresh = Json.truthy(m.get("fresh"));
        Map<String, Object> conflicts = new LinkedHashMap<>();
        if (fresh && files.isSplit(story)) {   // review 2026-12-09 #1: "fresh" (this page's first save into pieces), but another window or writer
            for (String p : files.allPieces(story).keySet()) conflicts.put(p, pieces.stamp(story, p));   // has split the story since: clearing the pieces would lose their save, so every file on disk goes back to be merged
            turns.drop(story, token);
            return Replies.no("conflicts", conflicts);
        }
        if (!fresh) {
            for (Object p : paths) {
                String now = pieces.stamp(story, (String) p);
                if (!Objects.equals(now, bases.get(p))) conflicts.put((String) p, now);
            }
            if (!conflicts.isEmpty()) {
                turns.drop(story, token);
                return Replies.no("conflicts", conflicts);
            }
        }
        if (Json.truthy(m.get("migrate")) || fresh) {   // review 2026-12-09 #3: every first save into pieces keeps the story as it was, whole (not only the oldest layout's)
            String whole = files.wholeText(story);
            if (whole != null) backups.keepWhole(story, whole, "-before-split");
            backups.trimWhole(story);   // the newest 60 whole-story files (review 2026-12-09 mac/web #26)
        }
        boolean backed = Json.truthy(m.get("backup")) && Long.valueOf(4).equals(files.layoutOf(story)) && backups.folderCopy(story, "");   // a story kept in pieces is copied here, so no whole story has to travel from the page
        if (fresh) files.clearOldPieces(story);   // an older layout: nothing of it may stay
        Map<String, Object> r = Replies.ok();
        r.put("backedUp", backed);
        r.put("lock", token);
        return r;
    }

    Map<String, Object> end(String folder, Path story, Map<String, Object> m) {
        if (m.get("lock") != null) turns.drop(story, m.get("lock"));
        stories.applyCard(folder, m.get("card"));
        files.dropOldCopies(story);
        Map<String, Object> r = Replies.ok();
        r.put("time", Times.clock());
        return r;
    }

    Map<String, Object> unlock(Path story, Map<String, Object> m) {
        if (m.get("lock") != null) turns.drop(story, m.get("lock"));
        return Replies.ok();
    }
}
