package scriptorium.saving.api;

import java.util.Map;

/**
 * What the page asks of one story, file by file, while it saves (the same requests the Mac app and the web store answer):
 * begin (take the story's turn), read, write, remove, end; and unlock, stamps, checks (lost saves and conflicted copies),
 * readCopy and dropCopy, presence and leave. Add-ons answer their own.
 */
public interface Saving {
    /** One request. A file error answers {ok: false, error} instead of dropping the connection, as the Mac app does. */
    Map<String, Object> call(String folder, Map<String, Object> request);
}
