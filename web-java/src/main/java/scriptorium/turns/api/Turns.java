package scriptorium.turns.api;

import java.io.IOException;
import java.nio.file.Path;

/** Saves take turns: one at a time for each story. */
public interface Turns {
    /** Takes the story's turn for {@code by}, if nobody else holds it. */
    Turn take(Path story, Object by) throws IOException;

    /** Is this save still the one holding the turn? If so it is kept for a while longer. */
    boolean hold(Path story, Object token);

    /** Lets the turn go, if it is this save's. */
    void drop(Path story, Object token);

    /** Takes the turn away whoever holds it: for a story that is about to leave the folder. */
    void discard(Path story) throws IOException;
}
