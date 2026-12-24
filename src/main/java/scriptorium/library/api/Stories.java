package scriptorium.library.api;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** The stories: one folder each in the stories folder, the same layout the Mac app and the web version use. */
public interface Stories {
    /** Where this story's folder is. */
    Path path(String folder);

    /** A folder name a story may have, with a data.json in it. */
    boolean isStory(String folder);

    /** Every story as its card shows it ({folder, title, chapters, modified}), the one changed last first. */
    List<Map<String, Object>> list();

    /** A new story, empty or with the example's names (the demo); answers its folder. */
    String create(String title, boolean demo) throws IOException;

    /** A copy of a story, named "… copy"; null when it can't be copied. */
    String duplicate(String folder) throws IOException;

    /** A new title (the folder keeps its name). */
    boolean rename(String folder, String title) throws IOException;

    /** Moves the story to the Trash, or the Recycle Bin on Windows (never deletes it outright). */
    boolean trash(String folder) throws IOException;

    /** One story kept directly in the stories folder (the oldest layout) is moved into a folder of its own. */
    void migrateOldest() throws IOException;

    /** After a save, the page's {title, chapters}: the story's card is rewritten only when one of them changed. */
    void applyCard(String folder, Object card);
}
