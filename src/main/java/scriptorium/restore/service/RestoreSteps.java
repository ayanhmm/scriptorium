package scriptorium.restore.service;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Map;

import scriptorium.history.api.Backups;
import scriptorium.library.api.StoryFiles;
import scriptorium.store.dao.BackupReadDao;
import scriptorium.store.dao.RestoreDao;
import scriptorium.turns.api.Turn;
import scriptorium.turns.api.Turns;
import scriptorium.util.Replies;

/**
 * One restore, step by step (a to h, as restore/README.md lists them). Until the swap the story is never changed: a failure
 * takes away .restoring and says so. The save turn is held from the start to the end, renewed between steps, and always let go.
 */
final class RestoreSteps {
    static final String NOT_LISTED = "That backup isn't in this story's list of earlier versions.";
    static final String LINKED = "This story's backups folder holds a shortcut (symbolic link). Scriptorium does not restore through one, because it could point anywhere on this computer. Remove it, then try again.";
    static final String UNFINISHED = "An earlier restore of this story didn't finish. Quit Scriptorium and start it again: it is put right when it starts.";
    static final String STAGE_FAILED = "The backup couldn't be copied, or the copy wasn't a story the app can open, so nothing was restored. The story wasn't changed.";
    static final String KEEP_FAILED = "The version you have now couldn't be kept in the backups, so nothing was restored. The story wasn't changed.";
    static final String TURN_LOST = "Another save took the story's turn part way through, so nothing was restored. The story wasn't changed. Try again.";
    static final String SWAP_FAILED = "The story's files couldn't be swapped, so the story was put back as it was. Nothing was restored.";

    static final String NOT_PUT_BACK = "The restore failed part way, and the story couldn't be put back yet. Nothing is lost: its files are safe in .restoring-old in the story's folder. Don't save here. Quit Scriptorium and start it again: the story is put back when it starts.";

    private final StoryFiles files;
    private final Turns turns;
    private final Backups backups;
    private final BackupReadDao reads;
    private final RestoreDao dao;
    private final BackupList list;
    private final RestoreSwap swap;
    private final RestoreFinish finish;
    private final Faults faults;

    RestoreSteps(StoryFiles files, Turns turns, Backups backups, BackupReadDao reads, RestoreDao dao, BackupList list, RestoreSwap swap, RestoreFinish finish, Faults faults) {
        this.files = files;
        this.turns = turns;
        this.backups = backups;
        this.reads = reads;
        this.dao = dao;
        this.list = list;
        this.swap = swap;
        this.finish = finish;
        this.faults = faults;
    }

    Map<String, Object> restore(String folder, Path story, Object name, Object writer) throws IOException {
        if (!(name instanceof String) || ((String) name).isEmpty() || ((String) name).contains("/") || ((String) name).contains("\\")) return Replies.no("error", NOT_LISTED);
        String refusal = files.refusal(story);   // a: never through a shortcut
        if (refusal != null) return Replies.no("error", refusal);
        if (reads.anyLink(story) || dao.tempIsLink(story)) return Replies.no("error", LINKED);
        Turn turn = turns.take(story, writer instanceof String && !((String) writer).isBlank() ? writer : "Restore");   // b
        if (!turn.taken()) return Replies.no("busy", turn.busy());
        try {
            return underTurn(folder, story, (String) name, turn.token());
        } finally {
            turns.drop(story, turn.token());
        }
    }

    private Map<String, Object> underTurn(String folder, Path story, String name, String token) throws IOException {
        Map<String, Object> chosen = list.one(story, name);
        if (chosen == null) return Replies.no("error", NOT_LISTED);
        if (dao.has(story, RestoreDao.OLD) || dao.has(story, RestoreDao.DONE)) return Replies.no("error", UNFINISHED);
        dao.clearStage(story);
        try {   // c: the backup is copied beside the story before anything else, as keeping the current version may trim it away
            faults.fail("stage");
            if ("folder".equals(chosen.get("kind"))) dao.stageFolder(story, name);
            else dao.stageWhole(story, new String(reads.wholeBytes(story, name), StandardCharsets.UTF_8));
            dao.touchStage(story);
            if (dao.stageHoldsLink(story) || dao.stageData(story) == null || !dao.stageDamaged(story).isEmpty()) throw new IOException("not a story");
        } catch (IOException | RuntimeException e) {
            dao.clearStage(story);
            return Replies.no("error", STAGE_FAILED);
        }
        faults.crash("staged");
        if (!holds(story, token)) return lost(story);
        try {   // d: what is there now is kept first
            faults.fail("backup");
            keepCurrent(story);
        } catch (IOException | RuntimeException e) {
            dao.clearStage(story);
            return Replies.no("error", KEEP_FAILED);
        }
        if (faults.is("lost")) turns.discard(story);
        if (!holds(story, token)) return lost(story);
        try {   // e and f
            swap.swap(story);
        } catch (RestoreSwap.NotPutBack e) {
            return Replies.no("error", NOT_PUT_BACK);
        } catch (IOException | RuntimeException e) {
            return Replies.no("error", SWAP_FAILED);
        }
        faults.crash("done");
        turns.hold(story, token);
        try {
            finish.finish(folder, story);   // g and h
        } catch (IOException | RuntimeException e) {
            Map<String, Object> r = Replies.ok();   // (the files are restored: what is left is finished at the next start)
            r.put("note", "The story was restored, but its history of versions couldn't all be written yet. It is finished when Scriptorium next starts.");
            return r;
        }
        return Replies.ok();
    }

    /** A folder copy of a story kept in pieces; one whole-story file of an older layout (its text as it is, if it can't be read). */
    private void keepCurrent(Path story) throws IOException {
        backups.makeFolder(story);
        if (files.isSplit(story)) {
            if (!backups.folderCopy(story, "-before-restore")) throw new IOException("copy failed");
            return;
        }
        String text = files.wholeText(story);
        if (text == null) text = dao.dataText(story);
        if (text == null) return;   // (no data.json at all: nothing to keep)
        backups.keepWhole(story, text, "-before-restore");
        backups.trimWhole(story);
    }

    private boolean holds(Path story, String token) { return turns.hold(story, token); }

    private Map<String, Object> lost(Path story) {
        dao.clearStage(story);
        return Replies.no("error", TURN_LOST);
    }
}
