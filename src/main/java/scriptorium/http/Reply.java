package scriptorium.http;

import java.util.Map;

/** What a request is answered with, before it is sent: the status and the JSON. */
public record Reply(int status, Object body) {
    public static Reply ok(Object body) { return new Reply(200, body); }

    public static Reply error(int status, String why) { return new Reply(status, Map.of("error", why)); }
}
