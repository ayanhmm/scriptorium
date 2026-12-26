package scriptorium.library.service;

import scriptorium.fields.CardFields;
import scriptorium.fields.MetaFields;
import scriptorium.fields.StoryFields;
import scriptorium.store.dao.CardDao;
import scriptorium.store.dao.StoryDao;
import scriptorium.store.dao.StoryFolderDao;
import scriptorium.util.Json;

import java.io.IOException;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Each story has a small card.json with what its card on the stories screen shows (title, chapters), so the screen never
 * opens a story to list it.
 */
public final class Cards {
    private final StoryFolderDao folders;
    private final StoryDao stories;
    private final CardDao cards;
    private final Map<String, String> known = new ConcurrentHashMap<>();   // folder -> "title\0chapters" the card holds, so a save rewrites it only when one of them changed
    private final Map<String, Long> saved = new ConcurrentHashMap<>();   // folder -> when its card says it was last saved (ms)
    private final Map<String, Long> made = new ConcurrentHashMap<>();   // folder -> when its card says the story was made (ms), when it is known

    public Cards(StoryFolderDao folders, StoryDao stories, CardDao cards) {
        this.folders = folders;
        this.stories = stories;
        this.cards = cards;
    }

    /** What a card says. */
    record Card(String title, int chapters) {}

    static String titleOf(Map<String, Object> story) {
        Map<String, Object> meta = story == null ? null : Json.map(story.get(StoryFields.META));
        Object t = meta == null ? null : meta.get("title");
        String s = t == null || Boolean.FALSE.equals(t) || "".equals(t) ? "" : (t instanceof String ? (String) t : String.valueOf(t)).strip();
        return s.isEmpty() ? "Untitled story" : s;
    }

    /** The story's card, or null when it is missing or unusable (damaged, another version, or copied in from another folder). */
    Card read(String folder) {
        Map<String, Object> c = cards.read(folders.path(folder));
        if (c != null && Long.valueOf(1).equals(c.get("v")) && folder.equals(c.get("folder")) && c.get("title") instanceof String && c.get(CardFields.CHAPTERS) instanceof Long) {
            if (c.get("saved") instanceof Number) saved.put(folder, ((Number) c.get("saved")).longValue());
            else saved.remove(folder);
            if (c.get("created") instanceof Number n && n.longValue() > 0) made.put(folder, n.longValue());
            else made.remove(folder);
            return new Card((String) c.get("title"), ((Long) c.get(CardFields.CHAPTERS)).intValue());
        }
        return null;
    }

    void write(String folder, String title, int chapters) { write(folder, title, chapters, false); }

    /**
     * Writes the card. isNew: the story was just made (a new story or a copy), so the card says when; otherwise the card keeps
     * the time it already had, and a story made before cards kept one has none (Home sorts it last: the time is never guessed).
     */
    void write(String folder, String title, int chapters, boolean isNew) {
        long now = System.currentTimeMillis();
        Long createdAt = isNew ? Long.valueOf(now) : null;
        if (!isNew) {
            Map<String, Object> was = cards.read(folders.path(folder));
            if (was != null && was.get("created") instanceof Number n && n.longValue() > 0) createdAt = n.longValue();
        }
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("v", 1);
        c.put("folder", folder);
        c.put("title", title);
        c.put(CardFields.CHAPTERS, chapters);
        if (createdAt != null) c.put("created", createdAt);   // when the story was made (Home's Newest and Oldest)
        c.put("saved", now);   // when: the stories screen shows the last save's time (data.json is rarely written by a save of a story in pieces: review 2026-12-09 mac/web #39)
        try {
            cards.write(folders.path(folder), Json.file(c) + "\n");
            known.put(folder, title + "\0" + chapters);
            saved.put(folder, now);
            if (createdAt != null) made.put(folder, createdAt);
        } catch (IOException ignored) {
            // (the card is made again from the story next time)
        }
    }

    void apply(String folder, Object card) {
        Map<String, Object> c = Json.map(card);
        if (c == null || !(c.get("title") instanceof String) || !(c.get(CardFields.CHAPTERS) instanceof Long)) return;
        String t = ((String) c.get("title")).strip();
        if (t.isEmpty()) t = "Untitled story";
        int ch = ((Long) c.get(CardFields.CHAPTERS)).intValue();
        Card now = read(folder);
        boolean stale = System.currentTimeMillis() - saved.getOrDefault(folder, 0L) > 60000;   // (the card also says when it was last saved, kept to the minute)
        if ((!(t + "\0" + ch).equals(known.get(folder)) && !(now != null && now.title().equals(t) && now.chapters() == ch)) || stale) write(folder, t, ch);
    }

    /**
     * What a story's card shows, from its card.json (the story isn't opened). A missing or unusable card (a new story, one
     * copied in by hand, an older version's) is made from the story once.
     */
    Map<String, Object> info(String folder) throws IOException {
        Path story = folders.path(folder);
        long mod = stories.modified(story);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("folder", folder);
        Card c = read(folder);
        if (c == null) c = fromStory(folder, story);
        out.put("title", c.title());
        out.put(CardFields.CHAPTERS, c.chapters());
        out.put("modified", Math.max(mod, saved.getOrDefault(folder, 0L)));
        Long createdAt = made.get(folder);
        if (createdAt != null) out.put("created", createdAt);
        return out;
    }

    private Card fromStory(String folder, Path story) {
        Map<String, Object> o = stories.read(story);
        String title = titleOf(o);
        List<Object> moments = o == null ? null : Json.list(o.get(StoryFields.MOMENTS));
        int chapters = moments == null ? 0 : moments.size();
        Map<String, Object> meta = o == null ? null : Json.map(o.get(StoryFields.META));
        if (meta != null && Long.valueOf(4).equals(meta.get(MetaFields.LAYOUT))) {
            Map<String, Object> ix = stories.chapterIndex(story);
            List<Object> ms = ix == null ? null : Json.list(ix.get(StoryFields.MOMENTS));
            if (ms != null) chapters = ms.size();
        }
        if (o != null) write(folder, title, chapters);
        return new Card(title, chapters);
    }
}
