package scriptorium.draft.service;

import scriptorium.fields.SaveMarks;
import scriptorium.library.api.StoryFiles;
import scriptorium.saving.api.Saving;
import scriptorium.story.check.BadStory;
import scriptorium.story.check.StoryCheck;
import scriptorium.story.pieces.Join;
import scriptorium.story.pieces.Split;
import scriptorium.util.Json;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

/** A story as it is on disk at one moment: its files, their stamps, and the same checked and split again, as a save would write them. */
final class DiskStory {
    /** Is it in pieces already? An older layout's first save writes every file. */
    final boolean split;
    final Map<String, String> raw;
    final Map<String, Object> stamps;
    /** The files that can't be read as story files: left alone. */
    final Set<String> damaged = new TreeSet<>();
    final Map<String, Map<String, Object>> pieces;

    DiskStory(String folder, Path story, StoryFiles files, Saving saving, StoryCheck check) {
        split = files.isSplit(story);
        raw = split ? files.allPieces(story) : Map.of();
        Map<String, Object> asked = saving.call(folder, Map.of("op", "stamps", "paths", new ArrayList<>(raw.keySet())));   // (a file changed in between is found by its words when it is written)
        stamps = asked.get("stamps") == null ? Map.of() : Json.map(asked.get("stamps"));
        Map<String, Map<String, Object>> read = new LinkedHashMap<>();
        raw.forEach((p, t) -> {
            Map<String, Object> o = Json.object(t);
            if (o == null) damaged.add(p);
            else read.put(p, o);
        });
        Map<String, Object> whole = split ? Join.whole(read) : files.readWhole(story);
        if (whole == null) throw new Refused("its data.json is not a story file");
        try {
            StoryCheck.Checked c = check.check(whole);
            if (!c.cuts().isEmpty()) throw new Refused(c.cuts().get(0) + ", so the version on disk is left as it is");
            pieces = Split.of(c.story(), read);
        } catch (BadStory e) {
            throw new Refused("the story on disk can't be read: " + e.getMessage());
        }
    }

    /** The files a save takes away when the new story has them no more: its own, never one that is damaged or belongs to nothing here. */
    List<String> gone(Set<String> kept) {
        List<String> out = new ArrayList<>();
        for (String p : raw.keySet()) {
            if (kept.contains(p) || damaged.contains(p)) continue;
            boolean text = p.startsWith("bodies/") || p.startsWith("snaps/");
            if (!text || pieces.containsKey(p) || raw.containsKey("entries/" + p.substring(p.indexOf('/') + 1))) out.add(p);
        }
        return out;
    }

    /** A file as it is kept, which may still be in an older form. */
    String asKept(String path) { return raw.get(path) == null ? null : Plain.text(path, Json.object(raw.get(path))); }

    /** Who saved this file last. */
    String by(String path) {
        Map<String, Object> o = Json.object(raw.get(path));
        return o != null && o.get(SaveMarks.BY) instanceof String s ? s : "";
    }

    /** This story can't be saved as it is; the message says why. */
    static final class Refused extends RuntimeException {
        private static final long serialVersionUID = 1L;

        Refused(String why) { super(why); }
    }
}
