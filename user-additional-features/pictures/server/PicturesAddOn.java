package scriptorium.addon.pictures;

import scriptorium.addons.plugin.AddOnHost;
import scriptorium.addons.plugin.AddOnServer;
import scriptorium.http.Http;
import scriptorium.util.Ids;
import scriptorium.util.Json;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The pictures add-on's server part (built with the app by run.sh): a story's pictures live in its images/ folder.
 * GET /img/&lt;story&gt;/&lt;file&gt; serves one (only plain file names, only from that folder, never through a shortcut);
 * POST /api/image/&lt;story&gt; adds one ({ext, data: base64}) under a new name and answers it.
 */
public final class PicturesAddOn implements AddOnServer {
    private static final Map<String, String> MIMES = Map.of("png", "image/png", "jpg", "image/jpeg", "jpeg", "image/jpeg", "gif", "image/gif", "webp", "image/webp");

    private AddOnHost app;
    private final PictureDao pictures = new PictureDao();

    @Override
    public void start(AddOnHost app) { this.app = app; }

    @Override
    public boolean route(Http h, String body) throws IOException {
        if (h.method.equals("GET") && h.path.startsWith("/img/")) {
            serve(h);
            return true;
        }
        if (h.method.equals("POST") && h.path.startsWith("/api/image/")) {
            String folder = app.story(h.path.substring("/api/image/".length()));
            Map<String, Object> m = Json.object(body);
            String name = folder == null || m == null ? null : add(folder, m.get("ext"), m.get("data"));
            if (name == null) h.json(400, Map.of("error", "That picture could not be read."));
            else h.json(200, Map.of("ok", true, "name", name));
            return true;
        }
        return false;
    }

    private void serve(Http h) throws IOException {
        String[] parts = h.path.substring("/img/".length()).split("/", -1);
        String folder = parts.length == 2 ? app.story(parts[0]) : null;
        String name = parts.length == 2 ? Http.decode(parts[1]) : "";
        byte[] picture = folder != null && app.rules().imageName.matcher(name).matches() ? pictures.read(app.stories().path(folder), name) : null;
        if (picture == null) {
            h.text(404, "");
            return;
        }
        String ext = name.contains(".") ? name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
        h.sendTagged(200, picture, null, MIMES.getOrDefault(ext, "application/octet-stream"), "private, no-cache", null);   // tagged: the browser keeps it and asks each time (a picture replaced under the same name shows at once)
    }

    /** A picture added to the story (png, jpg, gif, webp), saved in its images/ folder under a new name; answers the name, or null. */
    private String add(String folder, Object extObj, Object b64Obj) throws IOException {
        String ext = String.valueOf(extObj).toLowerCase(Locale.ROOT);
        if (ext.equals("jpeg")) ext = "jpg";
        String b64 = b64Obj instanceof String ? (String) b64Obj : "";
        if (!List.of("png", "jpg", "gif", "webp").contains(ext) || b64.length() > 14_000_000) return null;
        byte[] raw;
        try {
            raw = Base64.getDecoder().decode(b64);
        } catch (IllegalArgumentException e) {
            return null;
        }
        Path story = app.stories().path(folder);
        if (!app.storyFiles().links(story).isEmpty()) return null;   // review 2026-12-09 #4: a story whose folder holds a shortcut takes no pictures
        String name = "img-" + System.currentTimeMillis() + "-" + Ids.hex(2) + "." + ext;
        pictures.add(story, name, raw);
        return name;
    }
}
