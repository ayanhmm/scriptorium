package scriptorium.web.stories;

import scriptorium.addons.api.AddOnRoutes;
import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.library.api.Stories;
import scriptorium.saving.api.Saving;
import scriptorium.util.Json;
import scriptorium.util.Replies;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * What a window that has a story open asks about its files and about others, under /api/stories/&lt;story&gt;:
 * <ul>
 * <li>GET files/&lt;file&gt;: its text, stamp and fingerprint; POST stamps {paths}: which files are as they were</li>
 * <li>GET lost: saves and synced copies nobody merged; GET or DELETE lost/&lt;copy&gt;: one such copy</li>
 * <li>POST people {me, leave}: this window is open (or closing); who else is here</li>
 * <li>POST backups/&lt;backup&gt;/restore {writer}</li>
 * <li>POST addons/&lt;request&gt;: a request an add-on answers</li>
 * </ul>
 * Each answers {ok: true, …} or {ok: false, error}.
 */
public final class WindowApi implements Route {
    private final Stories stories;
    private final Saving saving;
    private final AddOnRoutes addOns;

    public WindowApi(Stories stories, Saving saving, AddOnRoutes addOns) {
        this.stories = stories;
        this.saving = saving;
        this.addOns = addOns;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        List<String> parts = Address.parts(h);
        if (parts == null || parts.size() < 2 || !stories.isStory(parts.get(0))) return false;
        String story = parts.get(0), what = parts.get(1), rest = String.join("/", parts.subList(2, parts.size()));
        Map<String, Object> asked = body == null || body.isEmpty() ? Map.of() : Json.object(body);
        if (asked == null) {
            h.json(400, Replies.no("error", "Bad request."));
            return true;
        }
        if (what.equals("addons") && h.method.equals("POST")) {
            addOn(h, story, rest, asked);
            return true;
        }
        Map<String, Object> request = switch (h.method) {
            case "POST" -> change(what, parts, asked);
            case "DELETE" -> what.equals("lost") && !rest.isEmpty() ? op("dropCopy", Map.of("copy", rest)) : null;
            case "PUT" -> null;
            default -> read(what, rest);
        };
        if (request == null) return false;
        h.json(200, saving.call(story, request));
        return true;
    }

    private static Map<String, Object> read(String what, String rest) {
        if (what.equals("files") && !rest.isEmpty()) return op("read", Map.of("path", rest));
        return what.equals("lost") ? rest.isEmpty() ? op("checks", Map.of()) : op("readCopy", Map.of("copy", rest)) : null;
    }

    private static Map<String, Object> change(String what, List<String> parts, Map<String, Object> asked) {
        if (parts.size() == 2 && what.equals("stamps")) return op("stamps", asked);
        if (parts.size() == 2 && what.equals("people")) return op(Json.truthy(asked.get("leave")) ? "leave" : "presence", asked);
        if (parts.size() != 4 || !what.equals("backups") || !parts.get(3).equals("restore")) return null;
        Map<String, Object> m = op("restore", asked);
        m.put("name", parts.get(2));
        return m;
    }

    private static Map<String, Object> op(String op, Map<String, Object> asked) {
        Map<String, Object> m = new LinkedHashMap<>(asked);
        m.put("op", op);
        return m;
    }

    private void addOn(Http h, String story, String request, Map<String, Object> asked) throws IOException {
        Map<String, Object> r;
        try {
            r = addOns.call(stories.path(story), request, asked);
        } catch (IOException | RuntimeException e) {
            r = Replies.no("error", "The story's files could not be used (" + e.getClass().getSimpleName() + ": " + e.getMessage() + ").");
        }
        h.json(r == null ? 404 : 200, r == null ? Replies.no("error", "Unknown request.") : r);
    }
}
