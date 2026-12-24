package scriptorium.restore.service;

import java.nio.file.Path;

import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.store.dao.RestoreDao;
import scriptorium.turns.api.Turn;
import scriptorium.turns.api.Turns;

/**
 * At start, before the stories are listed: a restore the program stopped in the middle of is put right, with the story's save
 * turn held. Left at .restoring-old, the original story comes back by its manifest; left at .restoring-done, the restore is
 * finished; a .restoring alone is removed. The program that stopped held the turn itself, so a turn that lapses within the time
 * a turn lasts (lockMs) is waited for; a story whose turn is still held after that, or whose folder holds a shortcut, is left.
 */
final class RestoreRepair {
    private final RestoreDao dao;
    private final Stories stories;
    private final StoryFiles files;
    private final Turns turns;
    private final RestoreSwap swap;
    private final RestoreFinish finish;
    private final long turnMs;

    RestoreRepair(RestoreDao dao, Stories stories, StoryFiles files, Turns turns, RestoreSwap swap, RestoreFinish finish, long turnMs) {
        this.dao = dao;
        this.stories = stories;
        this.files = files;
        this.turns = turns;
        this.swap = swap;
        this.finish = finish;
        this.turnMs = turnMs;
    }

    void repairAll() {
        for (String folder : dao.leftOver()) {
            try {
                repair(folder, stories.path(folder));
            } catch (Exception e) {
                System.err.println("Scriptorium: a restore of " + folder + " that stopped part way could not be put right yet (" + e.getMessage() + "); it is tried again at the next start.");
            }
        }
    }

    private void repair(String folder, Path story) throws Exception {
        if (dao.tempIsLink(story) || files.refusal(story) != null) return;   // never through a shortcut
        Turn turn = turns.take(story, "Restore (finishing)");
        Object until = turn.taken() || turn.busy() == null ? null : turn.busy().get("until");
        long wait = until instanceof Number ? ((Number) until).longValue() - System.currentTimeMillis() + 200 : -1;
        if (!turn.taken() && wait > 0 && wait <= turnMs + 1000) {   // most likely the stopped restore's own turn: it lapses soon
            System.out.println("Finishing a restore of " + folder + " that stopped part way: waiting for its save turn to lapse…");
            Thread.sleep(wait);
            turn = turns.take(story, "Restore (finishing)");
        }
        if (!turn.taken()) {
            System.err.println("Scriptorium: a restore of " + folder + " that stopped part way is left for now: someone else holds its save turn. It is put right at the next start.");
            return;
        }
        try {
            if (dao.has(story, RestoreDao.OLD)) {
                if (dao.has(story, RestoreDao.DONE)) return;   // (both: never made by a restore; left for a person to look at)
                swap.putBack(story);
            } else if (dao.has(story, RestoreDao.DONE)) {
                finish.finish(folder, story);
            } else {
                dao.clearStage(story);
            }
        } finally {
            turns.drop(story, turn.token());
        }
    }
}
