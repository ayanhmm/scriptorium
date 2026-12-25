package scriptorium.guide.api;

import java.io.IOException;
import java.util.List;
import java.util.Map;

/** The user's guide (docs/guide/), as the page /guide shows it. */
public interface Guide {
    /** Every part, in order: { name (its file's name without .md), title (its "# " line), text (the Markdown) }. */
    List<Map<String, Object>> parts() throws IOException;

    /** Is there a part of this name? (a name that is not a plain part's name never is) */
    boolean has(String name);

    /** A picture of the guide (in docs/guide/pictures/) by its file name, or null. */
    byte[] picture(String name) throws IOException;

    /** The kind of a picture's file name for its answer ("image/png" …), or null when it is not one the guide shows. */
    String pictureType(String name);
}
