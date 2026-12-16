package scriptorium.history.api;

import java.io.IOException;
import java.nio.file.Path;

/** The copies of a whole story kept in its backups folder. */
public interface Backups {
    /** A copy of the story's files as they are on disk now (for a story kept in pieces). False when it could not be made. */
    boolean folderCopy(Path story, String tag) throws IOException;

    /** A whole story in one file. */
    void keepWhole(Path story, String text, String tag) throws IOException;

    /** Only the newest whole-story files stay. */
    void trimWhole(Path story);

    /** Makes the backups folder, if there is none. */
    void makeFolder(Path story) throws IOException;
}
