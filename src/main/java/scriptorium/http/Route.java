package scriptorium.http;

import java.io.IOException;

/** One group of addresses. */
public interface Route {
    /** Answers the request and says true, or false when the address isn't one of these. body: null for a GET. */
    boolean answer(Http h, String body) throws IOException;
}
