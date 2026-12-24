package scriptorium.restore.service;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import scriptorium.store.dao.RestoreDao;

/**
 * Step e and f: the story's own files (data.json and every piece folder) go into .restoring-old, which first says which they
 * were (its manifest), and the backup's come in from .restoring. Once they all have, .restoring-old becomes .restoring-done in
 * one step: from then on the restore is finished, never undone. Until then, any failure, or a stop of the program (repaired
 * at the next start), puts every original back and takes away what came in.
 */
final class RestoreSwap {
    /** The swap failed and the story could not be put back either: its files wait in .restoring-old, for the next start. */
    static final class NotPutBack extends IOException {
        private static final long serialVersionUID = 1L;

        NotPutBack(Throwable cause) { super(cause); }
    }

    private final RestoreDao dao;
    private final Faults faults;

    RestoreSwap(RestoreDao dao, Faults faults) {
        this.dao = dao;
        this.faults = faults;
    }

    /** Swaps; on a failure the story is put back as it was and the failure is thrown on (NotPutBack when that failed too). */
    void swap(Path story) throws IOException {
        List<String> originals = dao.present(story), incoming = new ArrayList<>(dao.stageItems(story));
        incoming.retainAll(dao.storyItems());
        try {
            dao.startSwap(story, originals);
            int i = 0;
            for (String item : originals) {
                i++;
                faults.crash("out-" + i);
                faults.fail("out-" + i);
                dao.moveOut(story, item);
            }
            i = 0;
            for (String item : incoming) {
                i++;
                faults.crash("in-" + i);
                faults.fail("in-" + i);
                faults.fail("back");
                dao.moveIn(story, item);
            }
            dao.finishSwap(story);
        } catch (IOException | RuntimeException e) {
            try {
                faults.fail("back");
                putBack(story);
            } catch (IOException | RuntimeException back) {
                throw new NotPutBack(back);
            }
            throw e;
        }
    }

    /**
     * The story as it was before the swap, by the manifest: each original that was moved aside comes back (what came in in its
     * place is taken away first), an original never moved stays, and anything else of the story's own files came in, so it goes.
     * With no manifest nothing was moved yet. .restoring-old and .restoring are then removed.
     */
    void putBack(Path story) throws IOException {
        List<String> manifest = dao.manifest(story, false);
        if (manifest == null) {
            for (String n : dao.storyItems()) if (dao.isAside(story, n)) throw new IOException("The list of the story's files was lost part way through a restore; nothing was changed. Look in " + RestoreDao.OLD + " in the story's folder.");
        } else {
            for (String n : dao.storyItems()) {
                if (manifest.contains(n) && dao.isAside(story, n)) {
                    if (dao.inStory(story, n)) dao.removeFromStory(story, n);
                    dao.putBack(story, n);
                } else if (!manifest.contains(n) && dao.inStory(story, n)) {
                    dao.removeFromStory(story, n);
                }
            }
        }
        dao.dropOld(story);
        dao.clearStage(story);
    }
}
