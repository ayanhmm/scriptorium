package scriptorium.web.stories;

import scriptorium.http.Http;

import java.util.Arrays;
import java.util.List;

/** The parts of an address under /api/stories, decoded: the story's folder first. */
final class Address {
    static final String AT = "/api/stories";

    private Address() {}

    /** Null when the address isn't under /api/stories; empty for /api/stories itself. */
    static List<String> parts(Http h) {
        if (!h.path.equals(AT) && !h.path.startsWith(AT + "/")) return null;
        return Arrays.stream(h.path.substring(AT.length()).split("/")).filter(p -> !p.isEmpty()).map(Http::decode).toList();
    }
}
