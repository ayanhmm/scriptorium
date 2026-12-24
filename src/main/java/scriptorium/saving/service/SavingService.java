package scriptorium.saving.service;

import scriptorium.addons.api.AddOnRoutes;
import scriptorium.library.api.Stories;
import scriptorium.restore.api.Restores;
import scriptorium.saving.api.Saving;
import scriptorium.turns.api.Turns;
import scriptorium.util.Replies;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Map;

/** Sends each request of a save to the part that answers it. */
public final class SavingService implements Saving {
    private final Stories stories;
    private final Turns turns;
    private final SaveTurn saveTurn;
    private final PieceWrites writes;
    private final PieceReads reads;
    private final SharedRequests shared;
    private final AddOnRoutes addOns;
    private final Restores restores;

    public SavingService(Stories stories, Turns turns, SaveTurn saveTurn, PieceWrites writes, PieceReads reads, SharedRequests shared, AddOnRoutes addOns, Restores restores) {
        this.stories = stories;
        this.turns = turns;
        this.saveTurn = saveTurn;
        this.writes = writes;
        this.reads = reads;
        this.shared = shared;
        this.addOns = addOns;
        this.restores = restores;
    }

    @Override
    public Map<String, Object> call(String folder, Map<String, Object> m) {
        try {
            return callOrThrow(folder, m);
        } catch (IOException | RuntimeException e) {
            return Replies.no("error", "The story's files could not be used (" + e.getClass().getSimpleName() + ": " + e.getMessage() + ").");
        }
    }

    private Map<String, Object> callOrThrow(String folder, Map<String, Object> m) throws IOException {
        Path story = stories.path(folder);
        Object op = m.get("op"), token = m.get("lock");
        if (("write".equals(op) || "remove".equals(op)) && token != null && !turns.hold(story, token)) return Replies.no("lockLost", true);   // its turn lapsed: it starts again
        Map<String, Object> r = op instanceof String ? own((String) op, folder, story, m) : null;
        if (r == null && op instanceof String) r = addOns.call(story, (String) op, m);   // an add-on's own requests
        return r != null ? r : Replies.no("error", "Unknown request.");
    }

    /** File ▸ Restore a Previous Version…'s list. */
    private Map<String, Object> backupList(Path story) {
        Map<String, Object> r = Replies.ok();
        r.put("backups", restores.backups(story));
        return r;
    }

    /** The core's requests, or null when the op isn't one of them. */
    private Map<String, Object> own(String op, String folder, Path story, Map<String, Object> m) throws IOException {
        return switch (op) {
            case "begin" -> saveTurn.begin(story, m);
            case "read" -> reads.read(story, m);
            case "write" -> writes.write(story, m);
            case "remove" -> writes.remove(story, m);
            case "end" -> saveTurn.end(folder, story, m);
            case "unlock" -> saveTurn.unlock(story, m);
            case "stamps" -> reads.stamps(story, m);
            case "checks" -> shared.checks(story);
            case "presence", "leave" -> shared.presence(story, m.get("me"), op.equals("leave"));
            case "readCopy" -> shared.readCopy(story, m.get("copy"));
            case "dropCopy" -> shared.dropCopy(story, m.get("copy"));
            case "backups" -> backupList(story);
            case "restore" -> restores.restore(folder, story, m.get("name"), m.get("writer"));
            default -> null;
        };
    }
}
