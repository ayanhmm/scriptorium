package scriptorium.draft.api;

import scriptorium.http.Reply;

import java.util.List;
import java.util.Map;

/**
 * Edits that are not saved yet. Each is kept by the server, for one browser tab (or one program): the files changed, with every
 * step, so Undo works from page to page and a restart loses nothing. Only {@link #save} changes the story.
 */
public interface Drafts {
    /** Drafts of this story with something unsaved in them: [{id, by, at, files}]. */
    List<Map<String, Object>> unsaved(String folder);

    /** A new draft: {id, …state}. by: who is writing; restored: the story's last restore as this window opened it (null: as it is now). After a newer one the draft can't be saved. */
    Reply open(String folder, Object by, Object restored);

    /** Where a draft stands: {id, unsaved, undo, redo, files: what differs from the disk's, as {path: text or null}, bases, steps and built (the whole history, for a page that opens), stale}. */
    Reply state(String folder, String id);

    /** One request: step, all, undo, redo, save, discard or take (the same draft under a new id, for the tab that takes it over). */
    Reply ask(String folder, String id, String what, Map<String, Object> request);

    /**
     * Changes one thing in the story as the draft has it, as one step. method: POST adds, PUT changes, DELETE takes away.
     * at: what is changed (chapters, m1 …), as in the reading addresses.
     */
    Reply edit(String folder, String id, String method, List<String> at, Map<String, Object> fields);
}
