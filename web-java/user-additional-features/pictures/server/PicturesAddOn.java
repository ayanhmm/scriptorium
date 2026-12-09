package scriptorium;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.List;
import java.util.Map;

/**
 * The pictures add-on's server part (built with the app by run.sh): a story's pictures live in its images/ folder.
 * GET /img/&lt;story&gt;/&lt;file&gt; serves one (only plain file names, only from that folder, never through a shortcut);
 * POST /api/image/&lt;story&gt; adds one ({ext, data: base64}) under a new name and answers it.
 */
public final class PicturesAddOn implements AddOns.Server {
    private static final Map<String, String> MIMES = Map.of("png", "image/png", "jpg", "image/jpeg", "jpeg", "image/jpeg", "gif", "image/gif", "webp", "image/webp");
    private App app;

    @Override
    public void start(App app) { this.app = app; }

    @Override
    public boolean route(Http h, String body) throws IOException {
        if (h.method.equals("GET") && h.path.startsWith("/img/")) {
            String[] parts = h.path.substring("/img/".length()).split("/", -1);
            String folder = parts.length == 2 ? app.story(parts[0]) : null;
            String name = parts.length == 2 ? Http.decode(parts[1]) : "";
            Path f = folder != null && app.rules.imageName.matcher(name).matches() && !Files.isSymbolicLink(app.lib.path(folder).resolve("images")) ? app.lib.path(folder).resolve("images").resolve(name) : null;   // (review 2026-12-09 #4: never through a shortcut)
            if (f == null || !Disk.isFile(f)) {
                h.text(404, "");
                return true;
            }
            String ext = name.contains(".") ? name.substring(name.lastIndexOf('.') + 1).toLowerCase() : "";
            h.send(200, Files.readAllBytes(f), MIMES.getOrDefault(ext, "application/octet-stream"), Map.of("Cache-Control", "private, max-age=3600"));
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

    /** A picture added to the story (png, jpg, gif, webp), saved in its images/ folder under a new name; answers the name, or null. */
    String add(String folder, Object extObj, Object b64Obj) throws IOException {
        String ext = String.valueOf(extObj).toLowerCase();
        if (ext.equals("jpeg")) ext = "jpg";
        String b64 = b64Obj instanceof String ? (String) b64Obj : "";
        if (!List.of("png", "jpg", "gif", "webp").contains(ext) || b64.length() > 14_000_000) return null;
        byte[] raw;
        try {
            raw = Base64.getDecoder().decode(b64);
        } catch (IllegalArgumentException e) {
            return null;
        }
        Path imgs = app.lib.path(folder).resolve("images");
        if (!app.lib.links(app.lib.path(folder)).isEmpty()) return null;   // review 2026-12-09 #4: a story whose folder holds a shortcut takes no pictures
        Disk.mkdirs(imgs);
        String name = "img-" + System.currentTimeMillis() + "-" + Store.hex(2) + "." + ext;
        Disk.writeNew(imgs.resolve(name), raw);
        return name;
    }
}
