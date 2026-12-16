package scriptorium.sharing.service;

import scriptorium.config.StorageRules;
import scriptorium.store.dao.PresenceDao;
import scriptorium.util.Json;
import scriptorium.util.Texts;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Who else has the story open: each window writes a small file of its own every minute or so. */
final class Presence {
    private final StorageRules rules;
    private final PresenceDao presence;

    Presence(StorageRules rules, PresenceDao presence) {
        this.rules = rules;
        this.presence = presence;
    }

    /** The asking window's file is written (or, leave, removed). Answers everyone's files. */
    List<Map<String, Object>> of(Path story, Object meObj, boolean leave) throws IOException {
        long now = System.currentTimeMillis();
        List<Map<String, Object>> out = new ArrayList<>();
        if (presence.folderIsShortcut(story)) return out;   // a shortcut in place of the presence folder: nothing is written or cleared through it
        Map<String, Object> me = Json.map(meObj);
        String mid = me != null && me.get("id") instanceof String && rules.presenceId.matcher((String) me.get("id")).matches() ? (String) me.get("id") : null;
        if (mid != null && leave) {
            try {
                presence.delete(story, mid + ".json");
            } catch (IOException ignored) {
                // (it goes stale by itself)
            }
            return out;
        }
        if (mid != null) presence.write(story, mid + ".json", Json.file(entry(mid, me, now)));
        for (String n : presence.names(story)) {
            if (!n.endsWith(".json")) continue;
            if (presence.isShortcut(story, n)) continue;
            try {
                if (now - presence.modified(story, n) > rules.presenceStaleSeconds * 1000) {
                    presence.delete(story, n);
                    continue;
                }
            } catch (IOException e) {   // (review 2026-12-09 #22: one file that can't be read or removed is skipped; everyone else is still listed)
                continue;
            }
            Map<String, Object> o = presence.read(story, n);
            if (o != null && o.get("t") instanceof Number) out.add(o);
        }
        return out;
    }

    private static Map<String, Object> entry(String id, Map<String, Object> me, long now) {
        List<Object> editing = new ArrayList<>();
        List<Object> ed = Json.list(me.get("editing"));
        if (ed != null) for (Object k : ed) if (k instanceof String && editing.size() < 40) editing.add(Texts.cut((String) k, 200));
        Map<String, Object> o = new LinkedHashMap<>();
        o.put("id", id);
        o.put("name", Texts.cut(me.get("name") == null ? "" : String.valueOf(me.get("name")), 80));
        o.put("editing", editing);
        o.put("open", Texts.cut(me.get("open") == null ? "" : String.valueOf(me.get("open")), 200));
        o.put("saved", me.get("saved") instanceof String ? Texts.cut((String) me.get("saved"), 25) : null);
        o.put("t", now);
        return o;
    }
}
