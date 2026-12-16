package scriptorium.sharing.api;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** Several people on one story: who has it open, and the copies a syncing service leaves behind. */
public interface Sharing {
    /** me: {id, name, editing, open, saved} of the window asking; leave: it is closing. Answers everyone who has the story open. */
    List<Map<String, Object>> presence(Path story, Object me, boolean leave) throws IOException;

    /** Conflicted copies a syncing service left next to a story's files: [{path, copy, base}]. */
    List<Map<String, Object>> syncCopies(Path story);

    /** The file a conflicted copy is a copy of, or null when this isn't one. */
    String originalOf(Object copy);

    /** The copy's bytes, or null. */
    byte[] readCopy(Path story, String copy);

    /** Takes the copy away, if it can be. */
    void removeCopy(Path story, String copy);

    boolean copyThere(Path story, String copy);
}
