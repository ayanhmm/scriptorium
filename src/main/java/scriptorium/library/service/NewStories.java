package scriptorium.library.service;

import scriptorium.fields.StoryFields;
import scriptorium.config.StorageRules;
import scriptorium.library.api.StoryFiles;
import scriptorium.store.dao.app.SeedDao;
import scriptorium.store.dao.StoryDao;
import scriptorium.store.dao.StoryFolderDao;
import scriptorium.util.FileNames;
import scriptorium.util.Json;
import scriptorium.util.Texts;

import java.io.IOException;
import java.nio.file.Path;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Making a story, new or as a copy of another, in a folder of its own. */
public final class NewStories {
    private final StorageRules rules;
    private final StoryFolderDao folders;
    private final StoryDao stories;
    private final Cards cards;
    private final StoryFiles files;
    private final String demo;   // the example story's names, for New story with the box ticked

    public NewStories(StorageRules rules, StoryFolderDao folders, StoryDao stories, Cards cards, StoryFiles files, SeedDao seeds) {
        this.rules = rules;
        this.folders = folders;
        this.stories = stories;
        this.cards = cards;
        this.files = files;
        this.demo = seeds.demoStory();
    }

    /** A folder name from a title: plain letters and digits, dashes between, 40 characters at most ("story" when nothing is left). */
    static String slug(String title) {
        String s = Normalizer.normalize(title, Normalizer.Form.NFKD).replaceAll("[^\\x00-\\x7F]", "").toLowerCase(Locale.ROOT);   // (review 2026-12-09 #24: the same on every Mac, whatever its language)
        s = s.replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        if (s.length() > 40) s = s.substring(0, 40);
        s = s.replaceAll("^-+|-+$", "");
        return s.isEmpty() ? "story" : s;
    }

    /** A folder name for this title that nothing is using yet. */
    String freeFolder(String title) {
        String slugged = slug(title);
        String base = slugged.equals(rules.suggestionsFolder) || slugged.equals("deleted-stories") || FileNames.reserved(slugged) ? slugged + "-story" : slugged;   // never the agent-suggestions folder (a story there became every story's suggestions folder: review 2026-12-09 mac/web #38), nor a name Windows keeps for itself, like con (a story may move there later)
        return folders.freeName(base);
    }

    String create(String title, boolean wantDemo) throws IOException {
        String t = title == null ? "" : title.strip();
        t = Texts.cut(t, 120);   // (whole characters: review 2026-12-09 #25)
        if (t.isEmpty()) t = "Untitled story";
        String folder = freeFolder(t);
        Map<String, Object> data = wantDemo && demo != null ? Json.object(demo) : null;
        if (data == null) data = empty();
        Map<String, Object> meta = metaOf(data);
        meta.put("nextId", meta.containsKey("nextId") ? meta.get("nextId") : 1L);
        meta.put("saved", "");
        meta.put("id", "");
        meta.put("rev", "");
        meta.put("source", "");
        meta.put("title", t);
        data.put(StoryFields.META, meta);
        folders.make(folder);
        stories.writeNew(folders.path(folder), Json.file(data));
        List<Object> moments = Json.list(data.get(StoryFields.MOMENTS));
        cards.write(folder, t, moments == null ? 0 : moments.size(), true);
        return folder;
    }

    private static Map<String, Object> empty() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("version", 4L);
        data.put(StoryFields.META, new LinkedHashMap<>());
        for (String k : List.of(StoryFields.GROUPS, StoryFields.PLACES, StoryFields.ENTITIES, StoryFields.WEAPONS, StoryFields.MOMENTS, StoryFields.KEYS, StoryFields.WKEYS, StoryFields.FILTERS)) data.put(k, new ArrayList<>());
        return data;
    }

    /** A copy of the story's meta, to change. */
    static Map<String, Object> metaOf(Map<String, Object> story) {
        Map<String, Object> meta = Json.map(story.get(StoryFields.META));
        return meta == null ? new LinkedHashMap<>() : new LinkedHashMap<>(meta);
    }

    /** Refused (null) while its folder holds a shortcut: nothing is copied through one. */
    String duplicate(String folder) throws IOException {
        Path from = folders.path(folder);
        Map<String, Object> o = stories.read(from);
        if (o == null || !files.links(from).isEmpty()) return null;
        String title = Cards.titleOf(stories.read(from)) + " copy";
        String copy = freeFolder(title);
        Map<String, Object> meta = metaOf(o);
        meta.put("title", title);
        meta.put("id", "");
        meta.put("rev", "");
        o.put(StoryFields.META, meta);
        folders.make(copy);
        stories.writeNew(folders.path(copy), Json.file(o));
        Cards.Card old = cards.read(folder);   // a story kept in pieces has no chapters in data.json: its card knows them
        List<Object> moments = Json.list(o.get(StoryFields.MOMENTS));
        cards.write(copy, title, old != null ? old.chapters() : (moments == null ? 0 : moments.size()), true);
        folders.copyParts(folder, copy, rules.oldPieceDirs);
        return copy;
    }
}
