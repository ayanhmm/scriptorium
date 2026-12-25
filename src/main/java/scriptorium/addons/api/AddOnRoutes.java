package scriptorium.addons.api;

import scriptorium.http.Http;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Map;

/** The requests the installed add-ons answer. */
public interface AddOnRoutes {
    /** An add-on's own address (GET, body null; or POST). False when no add-on has it. */
    boolean route(Http h, String body) throws IOException;

    /** An add-on's own request about a story (POST /api/stories/<story>/addons/<op>), or null when no add-on has the op. */
    Map<String, Object> call(Path story, String op, Map<String, Object> request) throws IOException;
}
