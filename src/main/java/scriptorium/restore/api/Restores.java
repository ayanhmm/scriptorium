package scriptorium.restore.api;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** Going back to an earlier version of a whole story, from its backups folder (File ▸ Restore a Previous Version…). */
public interface Restores {
    /** The story's backups that can be restored, newest first: {name, date, chapters, characters, words, beforeRestore, kind}. */
    List<Map<String, Object>> backups(Path story);

    /** Puts one of the story's own backups in place of its files (the current version kept first). Answers {ok} or {ok: false, error | busy}. */
    Map<String, Object> restore(String folder, Path story, Object name, Object writer);

    /** The mark of the story's last restore ("" when it never was). A page that opened the story before it may not save over it. */
    String mark(Path story);

    /** At start, before the stories are listed: restores that stopped part way are undone, or finished. */
    void repairAll();
}
