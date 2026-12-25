package scriptorium.web.stories;

import scriptorium.draft.api.Drafts;
import scriptorium.http.Http;
import scriptorium.http.Reply;
import scriptorium.http.Route;
import scriptorium.library.api.Stories;
import scriptorium.util.Json;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Changing a story: /api/stories/&lt;story&gt;/drafts. POST there begins one; under a draft's id, POST step, all, undo, redo, save and discard,
 * and POST, PUT or DELETE a thing by the same address it is read at (chapters, chapters/m1, scenes/m1/s2, characters/Mira …).
 */
public final class DraftsApi implements Route {
    private static final String AT = "/api/stories/";
    private static final Set<String> REQUESTS = Set.of("step", "all", "undo", "redo", "save", "discard");

    private final Stories stories;
    private final Drafts drafts;
    private final String writer;

    public DraftsApi(Stories stories, Drafts drafts, String writer) {
        this.stories = stories;
        this.drafts = drafts;
        this.writer = writer;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.startsWith(AT)) return false;
        List<String> parts = Arrays.stream(h.path.substring(AT.length()).split("/")).filter(p -> !p.isEmpty()).map(Http::decode).toList();
        if (parts.size() < 2 || !parts.get(1).equals("drafts") || !stories.isStory(parts.get(0))) return false;
        Reply r = body == null ? read(parts) : change(h.method, parts, body.isEmpty() ? Map.of() : Json.object(body));
        h.json(r.status(), r.body());
        return true;
    }

    private Reply read(List<String> parts) {
        if (parts.size() == 2) return Reply.ok(Map.of("drafts", drafts.unsaved(parts.get(0))));
        return parts.size() == 3 ? drafts.state(parts.get(0), parts.get(2)) : Reply.error(404, "Not found.");
    }

    private Reply change(String method, List<String> parts, Map<String, Object> request) {
        if (request == null) return Reply.error(400, "Bad request.");
        String story = parts.get(0);
        if (parts.size() == 2) return method.equals("POST") ? drafts.open(story, request.getOrDefault("by", writer)) : Reply.error(405, "Not allowed.");
        if (parts.size() == 4 && method.equals("POST") && REQUESTS.contains(parts.get(3))) return drafts.ask(story, parts.get(2), parts.get(3), request);
        return parts.size() == 3 ? Reply.error(405, "Not allowed.") : drafts.edit(story, parts.get(2), method, parts.subList(3, parts.size()), request);
    }
}
