package scriptorium.web;

import scriptorium.http.Http;

import java.io.IOException;

/** One group of addresses. */
interface Route {
    /** Answers the request and says true, or false when the address isn't one of these. body: null for a GET. */
    boolean answer(Http h, String body) throws IOException;
}
