package scriptorium.story.service;

import scriptorium.fields.StoryFields;
import scriptorium.library.api.StoryFiles;
import scriptorium.story.api.StoryReading.Unreadable;
import scriptorium.story.check.BadStory;
import scriptorium.story.check.StoryCheck;
import scriptorium.story.pieces.Join;
import scriptorium.story.pieces.PieceNames;
import scriptorium.util.Json;

import java.nio.file.Path;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Opens a story: its files put together and checked, as the page does when it opens one. Texts are read only for the things asked for. */
final class BookFiles {
    private final StoryFiles files;
    private final StoryCheck check;

    BookFiles(StoryFiles files, StoryCheck check) {
        this.files = files;
        this.check = check;
    }

    /** withTexts: the things (char:Mira) whose texts and snapshots are wanted too. */
    Book open(Path story, String... withTexts) {
        Counts counts = new Counts();
        Set<String> read = new HashSet<>();
        boolean split = Long.valueOf(4).equals(files.layoutOf(story));
        Map<String, Object> doc = split ? Join.whole(pieces(story, counts, read, List.of(withTexts))) : files.readWhole(story);
        if (doc == null) throw new Unreadable("This story could not be opened: its data.json is not a story file.");
        try {
            StoryCheck.Checked checked = check.check(doc);
            counts.putBack(Json.map(checked.story().get(StoryFields.DETAILS)), read, !split);
            return new Book(checked.story(), checked.cuts());
        } catch (BadStory bad) {
            throw new Unreadable("This story could not be opened: " + bad.getMessage() + ".");
        }
    }

    private Map<String, Map<String, Object>> pieces(Path story, Counts counts, Set<String> read, List<String> withTexts) {
        Map<String, Map<String, Object>> pieces = new LinkedHashMap<>();
        files.descriptions(story).forEach((path, t) -> { Map<String, Object> o = Json.object(t); if (o != null) pieces.put(path, o); });   // (a damaged file is left out, as on the page)
        Set<String> uncounted = new HashSet<>();
        pieces.forEach((path, o) -> { if (path.startsWith("entries/") && Join.isKey(o.get("key")) && !counts.keep((String) o.get("key"), o)) uncounted.add((String) o.get("key")); });
        for (String key : withTexts) texts(story, key, pieces, read);
        uncounted.removeAll(read);
        for (String key : uncounted) {
            try {
                texts(story, key, pieces, read);
            } catch (Unreadable damaged) {
                // (told as it is, uncounted: asking for the chapter itself says what is wrong)
            }
        }
        return pieces;
    }

    private void texts(Path story, String key, Map<String, Map<String, Object>> pieces, Set<String> read) {
        for (String folder : List.of("bodies/", "snaps/")) {
            String path = folder + PieceNames.of(key);
            Map<String, Object> o = piece(story, path);
            if (o != null) pieces.put(path, o);
        }
        read.add(key);
    }

    /** One file; null when there is none. One that is there but damaged is never taken for empty. */
    private Map<String, Object> piece(Path story, String path) {
        String text = files.piece(story, path);
        if (text == null) return null;
        Map<String, Object> o = Json.object(text);
        if (o == null) throw new Unreadable(path + " is damaged (it is not a story file Scriptorium can read).");
        return o;
    }
}
