package scriptorium.library.service;

import scriptorium.fields.StoryFields;
import scriptorium.config.StorageRules;
import scriptorium.library.api.Stories;
import scriptorium.store.dao.StoryDao;
import scriptorium.store.dao.StoryFolderDao;
import scriptorium.util.Computer;
import scriptorium.util.FileNames;
import scriptorium.util.Json;

import java.io.IOException;
import java.nio.file.Path;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/** The stories in the stories folder. */
public final class LibraryService implements Stories {
    private final StorageRules rules;
    private final StoryFolderDao folders;
    private final StoryDao stories;
    private final Cards cards;
    private final NewStories made;
    private final Renaming renaming;

    public LibraryService(StorageRules rules, StoryFolderDao folders, StoryDao stories, Cards cards, NewStories made, Renaming renaming) {
        this.rules = rules;
        this.folders = folders;
        this.stories = stories;
        this.cards = cards;
        this.made = made;
        this.renaming = renaming;
    }

    @Override
    public Path path(String folder) { return folders.path(folder); }

    @Override
    public boolean isStory(String folder) {
        if (folder == null) return false;
        if (!rules.storyFolder.matcher(Normalizer.normalize(folder, Normalizer.Form.NFC)).matches()) return false;   // (checked in its NFC form)
        if (Computer.WINDOWS && !FileNames.fineOnWindows(folder)) return false;   // ("tale." would be the folder "tale" there, under another name)
        return folders.holdsStory(folder);
    }

    @Override
    public List<Map<String, Object>> list() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String n : folders.names()) {
            if (n.startsWith(".") || !isStory(n)) continue;
            try {
                out.add(cards.info(n));
            } catch (IOException | RuntimeException ignored) {
                // (gone between listing and reading, or not a story this version can read: the others are still listed, review 2026-12-09 mac/web #28)
            }
        }
        out.sort(Comparator.comparingLong(m -> -((Long) m.get("modified"))));
        return out;
    }

    @Override
    public String create(String title, boolean demo) throws IOException { return made.create(title, demo); }

    @Override
    public String duplicate(String folder) throws IOException { return made.duplicate(folder); }

    @Override
    public boolean rename(String folder, String title) throws IOException { return renaming.rename(folder, title); }

    @Override
    public boolean trash(String folder) throws IOException { return folders.moveToTrash(folder); }

    @Override
    public void migrateOldest() throws IOException {
        if (!folders.oldestStoryThere()) return;
        Map<String, Object> o = folders.oldestStory();
        Map<String, Object> meta = o == null ? null : Json.map(o.get(StoryFields.META));
        String title = meta != null && meta.get("title") != null ? String.valueOf(meta.get("title")) : "";
        String folder = made.freeFolder(title.isEmpty() ? "story" : title);
        folders.moveOldestInto(folder);
        stories.dropOldCopies(folders.root());
    }

    @Override
    public void applyCard(String folder, Object card) { cards.apply(folder, card); }
}
