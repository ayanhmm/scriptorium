package scriptorium.restore.service;

import scriptorium.fields.CardFields;
import scriptorium.fields.StoryFields;
import java.io.IOException;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

import scriptorium.history.api.History;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.store.dao.RestoreDao;
import scriptorium.util.Fingerprints;
import scriptorium.util.Ids;
import scriptorium.util.Json;
import scriptorium.util.Times;

/**
 * Steps g and h, once the files are swapped (.restoring-done): the restore mark is written, so a page that opened the story
 * before can't save over it; each file that changed is kept in versions/ as built on the one it replaced, and each the backup
 * didn't have as removed, so the next opening finds no lost saves; card.json is brought up to date; the temporary folders go.
 * Run again from the start after a stop part way, it does the same (a version kept twice does no harm).
 */
final class RestoreFinish {
    private final RestoreDao dao;
    private final History history;
    private final Stories stories;
    private final StoryFiles files;

    RestoreFinish(RestoreDao dao, History history, Stories stories, StoryFiles files) {
        this.dao = dao;
        this.history = history;
        this.stories = stories;
        this.files = files;
    }

    void finish(String folder, Path story) throws IOException {
        dao.writeMark(story, Times.utcTimeName() + "-" + Ids.hex(4));
        record(story);
        stories.applyCard(folder, card(story));
        dao.dropDone(story);
        dao.clearStage(story);
    }

    private void record(Path story) throws IOException {
        Map<String, byte[]> before = dao.storyFileBytes(story, true), now = dao.storyFileBytes(story, false);
        TreeSet<String> rels = new TreeSet<>(before.keySet());
        rels.addAll(now.keySet());
        String tomb = history.tombFingerprint();
        for (String rel : rels) {
            byte[] was = before.get(rel), is = now.get(rel);
            if (was != null && is != null && java.util.Arrays.equals(was, is)) continue;
            String base = was == null ? tomb : history.keepUnlogged(story, rel, was);
            if (is != null) history.log(story, rel, is, Fingerprints.of(is), List.of(base));
            else history.log(story, rel, dao.tomb(), tomb, List.of(base));
        }
    }

    /** What the stories screen shows: the title, and how many chapters (layout 4 keeps them in index/chapters.json). */
    private Map<String, Object> card(Path story) {
        Map<String, Object> data = dao.read(story, "data.json"), meta = data == null ? null : Json.map(data.get(StoryFields.META));
        Map<String, Object> chapters = Long.valueOf(4).equals(files.layoutOf(story)) ? dao.read(story, "index/chapters.json") : data;
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("title", meta != null && meta.get("title") instanceof String ? meta.get("title") : "");
        c.put(CardFields.CHAPTERS, (long) (chapters == null ? 0 : Json.listOrEmpty(chapters.get(StoryFields.MOMENTS)).size()));
        return c;
    }
}
