package scriptorium.saving.service;

import scriptorium.config.StorageRules;
import scriptorium.store.dao.PieceDao;
import scriptorium.util.Fingerprints;
import scriptorium.util.Json;
import scriptorium.util.Replies;
import scriptorium.util.Texts;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/** Reading one file of a story, and asking which files changed. */
public final class PieceReads {
    private final StorageRules rules;
    private final PieceDao pieces;

    public PieceReads(StorageRules rules, PieceDao pieces) {
        this.rules = rules;
        this.pieces = pieces;
    }

    /** A folder on the way to the file (entries/, bodies/, index/ …) is a shortcut: the file may be anywhere (the file itself is never followed). */
    private static boolean throughShortcut(Path story, String rel) {
        for (Path d = story.resolve(rel).getParent(); d != null && !d.equals(story) && d.startsWith(story); d = d.getParent()) if (Files.isSymbolicLink(d)) return true;
        return false;
    }

    Map<String, Object> read(Path story, Map<String, Object> m) {
        Object p = m.get("path");
        if (!rules.isPiece(p)) return Replies.no("error", "No such file.");
        String rel = (String) p;
        if (throughShortcut(story, rel)) return Replies.no("error", "The file " + rel + " is behind a shortcut, which Scriptorium never reads through.");
        byte[] data = pieces.read(story, rel);
        String text = Texts.utf8(data);
        if (data != null && text == null) return Replies.no("error", "The file " + rel + " is not readable text.");   // never taken for "no such file" (as the Mac app)
        Map<String, Object> r = Replies.ok();
        r.put("text", text);
        r.put("stamp", pieces.stamp(story, rel));
        r.put("fp", data == null ? null : Fingerprints.of(data));
        return r;
    }

    Map<String, Object> stamps(Path story, Map<String, Object> m) {
        Map<String, Object> stamps = new LinkedHashMap<>();
        for (Object p : Json.listOrEmpty(m.get("paths"))) if (rules.isPiece(p) && !throughShortcut(story, (String) p)) stamps.put((String) p, pieces.stamp(story, (String) p));
        Map<String, Object> r = Replies.ok();
        r.put("stamps", stamps);
        return r;
    }
}
