package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.library.api.Stories;

/** The story an address names. */
final class Named {
    private Named() {}

    /** The story folder at the end of the path (URL-encoded), when it is a story; null otherwise. */
    static String story(Stories stories, Http h, String prefix) {
        String folder = Http.decode(h.path.substring(prefix.length()));   // (Http.decode keeps a "+" as it is)
        return stories.isStory(folder) ? folder : null;
    }
}
