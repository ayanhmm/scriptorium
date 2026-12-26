package testsupport;

import scriptorium.util.Json;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

/** What the server answered: its code, its headers (names in lower case; of a repeated one, the last), and the body. */
public record Answer(int status, Map<String, String> headers, byte[] body) {
    public String text() { return new String(body, StandardCharsets.UTF_8); }

    /** A header's value, or "" when there is none (as Python's hd.get(name, "")). */
    public String header(String name) { return headers.getOrDefault(name.toLowerCase(java.util.Locale.ROOT), ""); }

    /** The body as JSON, or null when it isn't JSON. */
    public Object json() {
        try {
            return Json.parse(text());
        } catch (Json.Bad e) {
            return null;
        }
    }

    /** The body as a JSON object, or an empty one. */
    @SuppressWarnings("unchecked")
    public Map<String, Object> obj() {
        Object o = json();
        return o instanceof Map ? (Map<String, Object>) o : new java.util.LinkedHashMap<>();
    }

    /** The body as a JSON list, or an empty one. */
    @SuppressWarnings("unchecked")
    public List<Object> list() {
        Object o = json();
        return o instanceof List ? (List<Object>) o : new java.util.ArrayList<>();
    }
}
