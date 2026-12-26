package scriptorium.draft.service;

import scriptorium.fields.StoryFields;
import scriptorium.story.check.BadStory;
import scriptorium.story.check.StoryCheck;
import scriptorium.story.pieces.Join;
import scriptorium.story.pieces.Merge;
import scriptorium.story.pieces.Split;
import scriptorium.util.Ids;
import scriptorium.util.Js;
import scriptorium.util.Json;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.TreeSet;

/** What a save would write: the draft's changes put into the story as it is on disk now, someone else's changes merged in. */
final class Combined {
    /** What someone else changed since, in the files the draft touched ({path: text}); those that are not as the draft has them; and those both changed differently somewhere. */
    final Map<String, String> theirs = new LinkedHashMap<>();
    final TreeSet<String> different = new TreeSet<>(), undecided = new TreeSet<>(), by = new TreeSet<>();
    /** The new story's files, and the same as text. */
    Map<String, Map<String, Object>> pieces = Map.of();
    final Map<String, String> texts = new LinkedHashMap<>();
    String title = "";
    int chapters;

    Combined(DiskStory disk, Draft draft, StoryCheck check) {
        Map<String, String> now = Plain.texts(disk.pieces), result = new LinkedHashMap<>();
        draft.now().forEach((p, ours) -> {
            String was = draft.base(p), other = now.get(p);
            if (Plain.same(other, was) || Plain.same(was, disk.asKept(p))) {   // (as it would be written today, or as the file has it)
                result.put(p, ours);
                return;
            }
            theirs.put(p, other);
            if (!disk.by(p).isEmpty()) by.add(disk.by(p));
            if (Plain.same(other, ours)) return;
            different.add(p);
            Merge.Merged m = Merge.of(p, Json.object(was), Json.object(other), Json.object(ours), disk.by(p));
            if (!m.issues().isEmpty()) undecided.add(p);
            result.put(p, Plain.text(p, m.merged()));
        });
        if (undecided.isEmpty()) make(Plain.parsed(Plain.with(now, result)), check);
    }

    private void make(Map<String, Map<String, Object>> files, StoryCheck check) {
        StoryCheck.Checked c;
        try {
            c = check.check(Join.whole(files));
        } catch (BadStory e) {
            throw new DiskStory.Refused(e.getMessage());
        }
        if (!c.cuts().isEmpty()) throw new DiskStory.Refused(c.cuts().get(0) + (c.cuts().size() > 1 ? " (and " + (c.cuts().size() - 1) + " more)" : "") + ". Nothing was saved; shorten or split it, then save");
        Map<String, Object> meta = Json.map(c.story().get(StoryFields.META));
        if (!Json.truthy(meta.get("id"))) meta.put("id", Ids.hex(8));   // the story's identity is made once
        title = (String) meta.get("title");
        chapters = Json.list(c.story().get(StoryFields.MOMENTS)).size();
        pieces = Split.of(c.story(), files);
        pieces.forEach((p, o) -> texts.put(p, Js.file(o)));
    }
}
