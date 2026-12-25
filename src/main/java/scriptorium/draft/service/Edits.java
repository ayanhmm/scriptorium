package scriptorium.draft.service;

import scriptorium.http.Reply;
import scriptorium.library.api.StoryFiles;
import scriptorium.saving.api.Saving;
import scriptorium.story.check.BadStory;
import scriptorium.story.check.StoryCheck;
import scriptorium.story.pieces.Join;
import scriptorium.story.pieces.Split;
import scriptorium.util.Json;

import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** One change to one thing: the story is put together as the draft has it, changed, checked, and split again; the files that differ are the step. */
final class Edits {
    private final StoryFiles files;
    private final Saving saving;
    private final StoryCheck check;

    Edits(StoryFiles files, Saving saving, StoryCheck check) {
        this.files = files;
        this.saving = saving;
        this.check = check;
    }

    /** id: what was added or changed. refused: why nothing was done, or null. */
    record Edited(String id, Map<String, String> files, Map<String, String> bases, Reply refused) {}

    Edited edit(String folder, Path story, Draft draft, String method, List<String> at, Map<String, Object> fields) {
        DiskStory disk = new DiskStory(folder, story, files, saving, check);
        Map<String, String> onDisk = Plain.texts(disk.pieces);
        StoryCheck.Checked now = checked(Plain.parsed(Plain.with(onDisk, draft.now())));
        Map<String, Map<String, Object>> was = Split.of(now.story(), Plain.parsed(Plain.with(onDisk, draft.now())));
        Map<String, String> before = Plain.texts(was);   // (now: the files share their lists with the story, which is about to change)
        Things things = new Things(now.story());
        String id;
        try {
            id = things.change(method, at, fields);
        } catch (Things.NotThere e) {
            return new Edited(null, null, null, Reply.error(404, "Not found."));
        } catch (Things.NotSo e) {
            return new Edited(null, null, null, Reply.error(400, e.getMessage()));
        }
        Map<String, Object> after = checkedStory(now.story());
        String lost = method.equals("DELETE") ? null : new Things(after).notKept(at, id, fields);
        if (lost != null) return new Edited(null, null, null, Reply.error(400, lost));
        Map<String, String> changed = Plain.between(before, Plain.texts(Split.of(after, was))), bases = new LinkedHashMap<>();
        changed.keySet().forEach(p -> { if (!draft.touched(p)) bases.put(p, onDisk.get(p)); });
        return new Edited(id, changed, bases, null);
    }

    private Map<String, Object> checkedStory(Map<String, Object> story) {
        try {
            StoryCheck.Checked c = check.check(story);
            if (!c.cuts().isEmpty()) throw new DiskStory.Refused(c.cuts().get(0));
            return c.story();
        } catch (BadStory e) {
            throw new DiskStory.Refused(e.getMessage());
        }
    }

    private StoryCheck.Checked checked(Map<String, Map<String, Object>> pieces) { return new StoryCheck.Checked(checkedStory(Json.map(Join.whole(pieces))), List.of()); }
}
