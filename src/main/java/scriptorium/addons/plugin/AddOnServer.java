package scriptorium.addons.plugin;

import scriptorium.http.Http;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Map;

/**
 * An add-on's server part: the class its addon.json names as "server". Its server/*.java is built with the app, in the
 * package scriptorium.addon.&lt;its id without dashes&gt;.
 */
public interface AddOnServer {
    /** Started once, with what the app lets an add-on use. */
    default void start(AddOnHost app) {}

    /** Answers one of its own addresses (GET or POST), or false when the request isn't one of them. */
    default boolean route(Http h, String body) throws IOException { return false; }

    /** Answers one of its own requests about a story (POST /api/stories/<story>/addons/<op>), or null when the op isn't one of them. */
    default Map<String, Object> call(Path story, String op, Map<String, Object> m) throws IOException { return null; }
}
