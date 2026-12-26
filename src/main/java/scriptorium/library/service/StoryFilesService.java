package scriptorium.library.service;

import scriptorium.fields.MetaFields;
import scriptorium.fields.StoryFields;
import scriptorium.library.api.StoryFiles;
import scriptorium.store.dao.StoryDao;
import scriptorium.util.Fingerprints;
import scriptorium.util.Json;

import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** One story's files as a whole. */
public final class StoryFilesService implements StoryFiles {
    private static final String LINK_REFUSED = "This story's folder holds a shortcut (symbolic link): %s. Scriptorium does not read or write through one, because it could point anywhere on this computer. Remove it, then try again.";

    private final StoryDao stories;
    private final WholeStory whole;

    public StoryFilesService(StoryDao stories, WholeStory whole) {
        this.stories = stories;
        this.whole = whole;
    }

    @Override
    public Long layoutOf(Path story) {
        Map<String, Object> o = stories.read(story);
        Map<String, Object> meta = o == null ? null : Json.map(o.get(StoryFields.META));
        Object l = meta == null ? null : meta.get(MetaFields.LAYOUT);
        return l instanceof Long ? (Long) l : null;
    }

    /** A data.json that can't be read this instant, beside the pieces' folders, still counts (review 2026-12-09 mac/web #22: a first save would otherwise clear them). */
    @Override
    public boolean isSplit(Path story) {
        Long l = layoutOf(story);
        if (l != null) return l == 4;
        for (String d : List.of("index", "entries", "chart")) if (stories.isFolder(story, d)) return true;
        return false;
    }

    @Override
    public Map<String, Object> readWhole(Path story) { return whole.read(story); }

    /** No layout mark, so a restored backup is read as a whole story. */
    @Override
    public String wholeText(Path story) {
        if (Long.valueOf(4).equals(layoutOf(story))) return null;
        Map<String, Object> o = readWhole(story);
        if (o == null) return null;
        Map<String, Object> meta = Json.map(o.get(StoryFields.META));
        if (meta != null) {
            Map<String, Object> m = new LinkedHashMap<>(meta);
            m.remove(MetaFields.LAYOUT);
            o.put(StoryFields.META, m);
        }
        return Json.file(o);
    }

    @Override
    public Map<String, String> allPieces(Path story) { return stories.allPieces(story); }

    @Override
    public Map<String, String> descriptions(Path story) { return stories.descriptions(story); }

    @Override
    public String piece(Path story, String rel) { return stories.piece(story, rel); }

    /** The page puts the story together. With lazy, bodies/ and snaps/ aren't sent (their stamps say they are there): the page reads each when it is needed. */
    @Override
    public Map<String, Object> piecesForPage(Path story, boolean lazy) {
        Map<String, String> files = allPieces(story);
        Map<String, Object> stamps = new LinkedHashMap<>(), fps = new LinkedHashMap<>(), sent = new LinkedHashMap<>();
        for (Map.Entry<String, String> e : files.entrySet()) {
            stamps.put(e.getKey(), stories.stamp(story, e.getKey()));
            fps.put(e.getKey(), Fingerprints.of(e.getValue()));
            if (!lazy || !(e.getKey().startsWith("bodies/") || e.getKey().startsWith("snaps/"))) sent.put(e.getKey(), e.getValue());
        }
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("__pieces", 4);
        r.put("files", sent);
        r.put("stamps", stamps);
        r.put("fps", fps);
        r.put("lazy", lazy);
        return r;
    }

    /** Scriptorium never reads, copies, writes or removes through a shortcut. */
    @Override
    public List<String> links(Path story) { return stories.links(story); }

    @Override
    public String refusal(Path story) {
        List<String> links = links(story);
        return links.isEmpty() ? null : String.format(LINK_REFUSED, links.get(0));
    }

    @Override
    public void clearOldPieces(Path story) { stories.clearOldPieces(story); }

    @Override
    public void dropOldCopies(Path story) { stories.dropOldCopies(story); }
}
