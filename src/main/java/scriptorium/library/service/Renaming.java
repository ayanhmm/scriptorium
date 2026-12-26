package scriptorium.library.service;

import scriptorium.fields.SaveMarks;
import scriptorium.fields.StoryFields;
import scriptorium.history.api.Backups;
import scriptorium.history.api.History;
import scriptorium.library.api.StoryFiles;
import scriptorium.store.dao.StoryDao;
import scriptorium.store.dao.StoryFolderDao;
import scriptorium.util.Fingerprints;
import scriptorium.util.Json;
import scriptorium.util.Texts;
import scriptorium.util.Times;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** A new title for a story. The title's earlier version is kept, and the new one is logged as built on it, as a save's is. */
public final class Renaming {
    private final StoryFolderDao folders;
    private final StoryDao stories;
    private final Cards cards;
    private final StoryFiles files;
    private final History history;
    private final Backups backups;

    public Renaming(StoryFolderDao folders, StoryDao stories, Cards cards, StoryFiles files, History history, Backups backups) {
        this.folders = folders;
        this.stories = stories;
        this.cards = cards;
        this.files = files;
        this.history = history;
        this.backups = backups;
    }

    boolean rename(String folder, String title) throws IOException {
        Path story = folders.path(folder);
        byte[] was = stories.bytes(story);   // review 2026-12-09 #5: the title is changed in exactly the bytes that were read, and the new version is logged as built on those
        Map<String, Object> o = Json.object(Texts.utf8(was));
        String t = title == null ? "" : title.strip();
        t = Texts.cut(t, 120);   // (whole characters: review 2026-12-09 #25)
        if (o == null || t.isEmpty()) return false;
        backups.makeFolder(story);
        String whole = files.wholeText(story);
        if (whole != null) {   // an older layout: the whole story, in one file (named uniquely, the newest 60 kept: review 2026-12-09 mac/web #26)
            backups.keepWhole(story, whole, "-before-rename");
            backups.trimWhole(story);
        }
        String oldFp = history.keepUnlogged(story, "data.json", was);
        Map<String, Object> meta = NewStories.metaOf(o);
        meta.put("title", t);
        o.put(StoryFields.META, meta);
        o.remove(SaveMarks.BY);   // this version is the rename's, not the last save's: nobody is named for it, and its time is now
        o.put(SaveMarks.AT, Times.isoNow());
        if (oldFp != null) o.put(SaveMarks.PARENT, oldFp);
        stories.write(story, Json.file(o));
        byte[] now = stories.bytes(story);
        if (oldFp != null && now != null) history.log(story, "data.json", now, Fingerprints.of(now), List.of(oldFp));
        Cards.Card card = cards.read(folder);
        List<Object> moments = Json.list(o.get(StoryFields.MOMENTS));
        cards.write(folder, t, card != null ? card.chapters() : (moments == null ? 0 : moments.size()));
        return true;
    }
}
