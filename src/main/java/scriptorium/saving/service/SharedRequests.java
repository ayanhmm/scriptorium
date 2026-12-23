package scriptorium.saving.service;

import scriptorium.history.api.History;
import scriptorium.library.api.StoryFiles;
import scriptorium.sharing.api.Sharing;
import scriptorium.util.Replies;
import scriptorium.util.Texts;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** The requests that are about other people or other saves: what got lost, conflicted copies, who else is here. */
public final class SharedRequests {
    private final StoryFiles files;
    private final History history;
    private final Sharing sharing;

    public SharedRequests(StoryFiles files, History history, Sharing sharing) {
        this.files = files;
        this.history = history;
        this.sharing = sharing;
    }

    /** Saves that were lost (two at the same moment) and syncing services' conflicted copies, to merge back in. */
    Map<String, Object> checks(Path story) {
        List<Map<String, Object>> lost = new ArrayList<>();
        for (String rel : files.allPieces(story).keySet()) lost.addAll(history.lostSaves(story, rel, null));
        Map<String, Object> r = Replies.ok();
        r.put("lost", lost);
        r.put("copies", sharing.syncCopies(story));
        return r;
    }

    /** Who else has the story open (each window says so every minute or so), and leaving it. */
    Map<String, Object> presence(Path story, Object me, boolean leave) throws IOException {
        List<Map<String, Object>> people = sharing.presence(story, me, leave);
        Map<String, Object> r = Replies.ok();
        r.put("now", System.currentTimeMillis());
        r.put("people", people);
        return r;
    }

    Map<String, Object> readCopy(Path story, Object copy) {
        String refused = files.refusal(story);
        if (refused != null) return Replies.no("error", refused);
        String rel = sharing.originalOf(copy);
        if (rel == null) return Replies.no("error", "No such file.");
        byte[] data = sharing.readCopy(story, (String) copy);
        if (data != null && Texts.utf8(data) == null) return Replies.no("error", "That copy is not readable text.");
        Map<String, Object> r = Replies.ok();
        r.put("text", Texts.utf8(data));
        r.put("path", rel);
        return r;
    }

    Map<String, Object> dropCopy(Path story, Object copy) throws IOException {
        String rel = sharing.originalOf(copy);
        if (rel == null) return Replies.no("error", "No such file.");
        byte[] data = sharing.readCopy(story, (String) copy);
        String refused = files.refusal(story);   // review 2026-12-09 #4: the copy is kept among the versions: never through a shortcut
        if (refused != null) return Replies.no("error", refused);
        if (data != null) {
            history.keepUnlogged(story, rel, data);   // kept with the file's versions before it goes
            sharing.removeCopy(story, (String) copy);
        }
        if (sharing.copyThere(story, (String) copy)) return Replies.no("error", "That copy could not be removed.");
        return Replies.ok();
    }
}
