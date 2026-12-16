package scriptorium.turns.service;

import scriptorium.config.StorageRules;
import scriptorium.store.dao.LockDao;
import scriptorium.turns.api.Turn;
import scriptorium.turns.api.Turns;
import scriptorium.util.Ids;
import scriptorium.util.Json;
import scriptorium.util.Times;

import java.io.IOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/** The turn to save is the story's lock file. */
public final class LockTurns implements Turns {
    private final StorageRules rules;
    private final LockDao locks;

    public LockTurns(StorageRules rules, LockDao locks) {
        this.rules = rules;
        this.locks = locks;
    }

    /** The story's lock: null if there is none, an empty map if it can't be read (being written this instant, or damaged). */
    private Map<String, Object> readLock(Path story) {
        if (!locks.exists(story)) return null;
        Map<String, Object> o = locks.read(story);
        return o == null ? new LinkedHashMap<>() : o;
    }

    /**
     * A save starts by making the story's lock file, which the file system makes only if it isn't there (one step, so only
     * one save can), saying who is saving and until when; it lapses after lockMs unless the save keeps going.
     */
    @Override
    public Turn take(Path story, Object by) throws IOException {
        for (int i = 0; i < 4; i++) {
            long now = System.currentTimeMillis();
            String token = Ids.hex(12);
            Map<String, Object> lock = new LinkedHashMap<>();
            lock.put("token", token);
            String who = by == null ? "" : String.valueOf(by);
            lock.put("by", who.length() > 80 ? who.substring(0, 80) : who);
            lock.put("until", now + rules.lockMs);
            lock.put("at", Times.isoNow());
            try {
                locks.create(story, Json.write(lock));
                return new Turn(token, null);
            } catch (FileAlreadyExistsException e) {
                Map<String, Object> cur = readLock(story);
                if (cur == null) continue;   // let go a moment ago
                Object until = cur.get("until");
                if (!(until instanceof Number)) {   // unreadable: someone is making it right now, unless it is old
                    try {
                        if (now - locks.modified(story) < rules.lockMs) return busy("", now + 1000);
                    } catch (IOException gone) {
                        continue;
                    }
                } else if (((Number) until).doubleValue() > now) {
                    return busy(cur.get("by") == null ? "" : String.valueOf(cur.get("by")), until);
                }
                clearLapsed(story, cur);
            }
        }
        return busy("", System.currentTimeMillis() + 1000);
    }

    /** A lapsed lock is moved aside (only one save can move it), then made again. */
    private void clearLapsed(Path story, Map<String, Object> cur) {
        try {
            Path aside = locks.moveAside(story, ".stale-" + Ids.hex(4));
            Map<String, Object> moved = locks.readAt(aside);
            Object mt = moved == null ? null : moved.get("token");
            if (mt == null ? cur.get("token") != null : !mt.equals(cur.get("token"))) locks.putBack(story, aside);   // taken again in between: given back
            else locks.remove(aside);
        } catch (IOException ignored) {
            // (someone else moved it first)
        }
    }

    private static Turn busy(String by, Object until) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("by", by);
        m.put("until", until);
        return new Turn(null, m);
    }

    /** Each file written keeps a long save going: its lock is kept for another lockMs. */
    @Override
    public boolean hold(Path story, Object token) {
        Map<String, Object> cur = readLock(story);
        if (cur == null || cur.isEmpty() || token == null || !token.equals(cur.get("token"))) return false;
        cur.put("until", System.currentTimeMillis() + rules.lockMs);
        try {
            locks.write(story, Json.write(cur));
        } catch (IOException ignored) {
            // (it still holds it)
        }
        return true;
    }

    @Override
    public void drop(Path story, Object token) {
        Map<String, Object> cur = readLock(story);
        if (cur != null && token != null && token.equals(cur.get("token"))) {
            try {
                locks.delete(story);
            } catch (IOException ignored) {
                // (it lapses by itself)
            }
        }
    }

    @Override
    public void discard(Path story) throws IOException { locks.delete(story); }
}
