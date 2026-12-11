package scriptorium.library.service;

import scriptorium.http.Reply;
import scriptorium.library.api.Shelf;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.turns.api.Turn;
import scriptorium.turns.api.Turns;
import scriptorium.util.Json;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** The stories screen's requests, each on a story taking that story's turn. */
public final class ShelfService implements Shelf {
    private final Stories stories;
    private final StoryFiles files;
    private final Turns turns;

    public ShelfService(Stories stories, StoryFiles files, Turns turns) {
        this.stories = stories;
        this.files = files;
        this.turns = turns;
    }

    @Override
    public Reply ask(Map<String, Object> m) {
        if (m == null) return Reply.error(400, "Bad request.");
        Object kind = m.get("type");
        String folder = m.get("folder") == null ? "" : String.valueOf(m.get("folder"));
        try {
            if ("new".equals(kind)) return Reply.ok(Map.of("open", stories.create(Json.str(m.get("title")), Json.truthy(m.get("demo")))));
            if (!stories.isStory(folder)) return Reply.error(404, "No such story.");
            if (!List.of("rename", "duplicate", "delete").contains(kind)) return Reply.error(404, "Not found.");
            Path story = stories.path(folder);
            String refused = files.refusal(story);   // review 2026-12-09 #4: nothing is written through a shortcut in a story's folder (as a save refuses)
            if (refused != null && !"delete".equals(kind)) return Reply.ok(Map.of("error", refused));
            return onStory((String) kind, folder, story, m);
        } catch (IOException e) {
            return Reply.error(500, String.valueOf(e.getMessage()));
        }
    }

    /** Review 2026-12-09 #5: renaming, copying and deleting take the story's turn, as a save does. */
    private Reply onStory(String kind, String folder, Path story, Map<String, Object> m) throws IOException {
        Turn turn = turns.take(story, "the stories screen");
        if (!turn.taken()) {
            Map<String, Object> busy = turn.busy();
            String by = busy == null || !Json.truthy(busy.get("by")) ? "Someone" : String.valueOf(busy.get("by"));
            return Reply.ok(Map.of("error", by + " is saving this story right now. Try again in a moment."));
        }
        boolean moved = false;
        try {
            if (kind.equals("rename")) return Reply.ok(Map.of("ok", stories.rename(folder, Json.str(m.get("title")))));
            if (kind.equals("duplicate")) return Reply.ok(Map.of("ok", stories.duplicate(folder) != null));
            turns.discard(story);   // (its turn goes with it: the story leaves the folder whole, without a stray lock)
            moved = stories.trash(folder);
            return moved ? Reply.ok(Map.of("ok", true)) : Reply.error(500, "The story could not be moved to the Trash.");
        } finally {
            if (!moved) turns.drop(story, turn.token());
        }
    }
}
