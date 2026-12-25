package scriptorium.web.backup;

import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.util.Json;
import scriptorium.wholebackup.api.WholeBackups;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

/**
 * Site Settings ▸ Storage, behind the secret (and counted as heavy work by RateLimit):
 * POST /api/backup/make {oldVersions, settings} makes a backup of everything; GET /api/backup/file?name=… sends it;
 * POST /api/backup/inspect (the zip itself as the body, read a little at a time) checks a backup and describes it;
 * POST /api/backup/read {token, choices, settings} reads its stories back.
 */
public final class BackupRoute implements Route {
    /** The largest backup that may be sent back in. */
    public static final long MOST = 16L << 30;

    private final WholeBackups backups;

    public BackupRoute(WholeBackups backups) { this.backups = backups; }

    /** The one request whose body is not read first: the backup sent back in. */
    public Route upload() {
        return (h, none) -> {
            if (!h.path.equals("/api/backup/inspect")) return false;
            long n = h.bodyLength();
            if (n < 0) {
                h.json(411, Map.of("ok", false, "error", "The file's size wasn't sent. Choose the backup again."));
                return true;
            }
            Map<String, Object> r;
            try (InputStream in = h.ex.getRequestBody()) {
                r = backups.receive(in, n, MOST);
                in.transferTo(java.io.OutputStream.nullOutputStream());   // (whatever was not read, when it was refused for its size)
            } catch (IOException e) {
                r = Map.of("ok", false, "error", "The backup didn't arrive whole. Choose it again.");
            }
            h.json(Boolean.TRUE.equals(r.get("ok")) ? 200 : 400, r);
            return true;
        };
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.startsWith("/api/backup/")) return false;
        if (body == null) {
            if (!h.path.equals("/api/backup/file")) return false;
            Path f = backups.made(h.query.get("name"));
            if (f == null) {
                h.json(404, Map.of("error", "That backup isn't here any more. Make it again."));
                return true;
            }
            h.sendStream(200, Files.newInputStream(f), Files.size(f), "application/zip", Map.of("Content-Disposition", "attachment; filename=\"" + f.getFileName() + "\""));
            return true;
        }
        Map<String, Object> m = Json.object(body);
        if (m == null) m = Map.of();
        Map<String, Object> r;
        if (h.path.equals("/api/backup/make")) r = backups.make(Json.truthy(m.get("oldVersions")), Json.truthy(m.get("settings")));
        else if (h.path.equals("/api/backup/read")) r = backups.readBack(m.get("token"), m.get("choices"), m.get("settings"));
        else return false;
        h.json(Boolean.TRUE.equals(r.get("ok")) ? 200 : 400, r);
        return true;
    }
}
