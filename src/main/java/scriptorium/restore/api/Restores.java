package scriptorium.restore.api;

import scriptorium.util.Replies;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** Going back to an earlier version of a whole story, from its backups folder (Settings ▸ Restore a previous version…). */
public interface Restores {
    String RESTORED_SINCE = "This story was restored to an earlier version after you opened it, so nothing was saved: saving now would overwrite the restored story. To keep your changes, use File \u25B8 Export a Copy, then reload the page.";

    /** The story's backups that can be restored, newest first: {name, date, chapters, characters, words, beforeRestore, kind}. */
    List<Map<String, Object>> backups(Path story);

    /** Puts one of the story's own backups in place of its files (the current version kept first). Answers {ok} or {ok: false, error | busy}. */
    Map<String, Object> restore(String folder, Path story, Object name, Object writer);

    /** The mark of the story's last restore ("" when it never was). A page that opened the story before it may not save over it. */
    String mark(Path story);

    /** Why a page that opened the story with this mark may not save: it was restored since, and the save would overwrite or mix in the old story. Null when it may. */
    default Map<String, Object> refusal(Path story, Object opened) {
        if (mark(story).equals(opened instanceof String ? opened : "")) return null;
        Map<String, Object> r = Replies.no("error", RESTORED_SINCE);
        r.put("restored", true);
        return r;
    }

    /** Gives a story a new restore mark (one read back from a backup in place of another): pages that opened the one before may not save over it. */
    void markPutBack(Path story) throws java.io.IOException;

    /** At start, before the stories are listed: restores that stopped part way are undone, or finished. */
    void repairAll();
}
