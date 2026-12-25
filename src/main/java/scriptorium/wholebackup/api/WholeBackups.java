package scriptorium.wholebackup.api;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Path;
import java.util.Map;

/**
 * Site Settings ▸ Storage: Back up everything (every story in one zip) and Read a backup back (a preview first, then each
 * story kept beside, put in place of the one here, or skipped).
 */
public interface WholeBackups {
    /** What the page says beside the button: a backup holds what is saved. */
    String UNSAVED = "Edits not saved yet on pages that are open are not in the backup. Save them first.";

    /**
     * Makes a backup of every story (oldVersions: with their versions/ and backups/ folders; settings: with this computer's
     * settings, never the port). Answers {ok, name, size, stories, skipped: [{folder, why}]} or {ok: false, error}.
     */
    Map<String, Object> make(boolean oldVersions, boolean settings);

    /** A backup made here, by its name, to be sent to the browser; null when there is none. */
    Path made(Object name);

    /**
     * A backup sent by the browser (read a little at a time, at most max bytes): kept for an hour, checked whole, and
     * described. Answers {ok, token, made, settings, oldVersions, stories: [{folder, title, saved, exists, damaged}]} or
     * {ok: false, error} (nothing kept).
     */
    Map<String, Object> receive(InputStream body, long length, long max) throws IOException;

    /**
     * Reads the stories of a backup that was sent back in. choices: {folder: "keep" | "replace" | "skip"} ("keep", keep both, when
     * not given); settings: true to put its settings back too. Answers {ok, stories: [{folder, as, done, why}], settings}.
     */
    Map<String, Object> readBack(Object token, Object choices, Object settings);

    /** At start: a read that stopped part way leaves no half story; a story moved aside comes back, or goes to the Trash once replaced. */
    void repairAll();
}
