package scriptorium;

import scriptorium.addons.plugin.AddOnHost;
import scriptorium.addons.plugin.AddOnServer;
import scriptorium.http.Http;

import java.io.IOException;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/** A test add-on's server part: one address of its own and one save-time request (only for the checks). */
public final class TestAddOn implements AddOnServer {
    private String started = "";

    @Override
    public void start(AddOnHost app) { started = app.stories() != null ? "yes" : "no"; }   // (add-ons start before the page is put together: review 2026-12-09 #18)

    @Override
    public boolean route(Http h, String body) throws IOException {
        if (!h.path.equals("/addons/test/ping") || !h.method.equals("GET")) return false;
        h.json(200, Map.of("pong", true, "started", started));
        return true;
    }

    @Override
    public Map<String, Object> call(Path story, String op, Map<String, Object> m) {
        if (!"testEcho".equals(op)) return null;
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("ok", true);
        r.put("echo", m.get("x"));
        r.put("story", story.getFileName().toString());
        return r;
    }
}
