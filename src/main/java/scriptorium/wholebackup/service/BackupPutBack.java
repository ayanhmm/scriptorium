package scriptorium.wholebackup.service;

import scriptorium.history.api.Backups;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.restore.api.Restores;
import scriptorium.store.dao.backup.WholeBackupDao;
import scriptorium.store.dao.backup.ZipListing;
import scriptorium.turns.api.Turn;
import scriptorium.turns.api.Turns;
import scriptorium.util.Json;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipFile;

/**
 * Reading stories back, each whole or not at all: unpacked beside the stories (.reading-backup/&lt;token&gt;/new/), checked,
 * then moved in under its own name, or a free one ("keep both"). A story it replaces holds its save turn, is kept first in its
 * own backups (-before-restore, as Restore does), is moved aside in one step, and goes to the Trash only once the new one is in
 * (its backups and versions stay with the new one). A stop at any point leaves no half story: see repair().
 */
final class BackupPutBack {
    static final String KEEP = "keep", REPLACE = "replace", SKIP = "skip";

    private final Stories stories;
    private final StoryFiles files;
    private final Turns turns;
    private final Backups backups;
    private final Restores restores;
    private final WholeBackupDao dao;
    private final Faults faults;

    BackupPutBack(Stories stories, StoryFiles files, Turns turns, Backups backups, Restores restores, WholeBackupDao dao, Faults faults) {
        this.stories = stories;
        this.files = files;
        this.turns = turns;
        this.backups = backups;
        this.restores = restores;
        this.dao = dao;
        this.faults = faults;
    }

    /** One story: answers {folder, as, done: added | replaced | skipped | damaged | busy | failed, why}. */
    Map<String, Object> story(String token, ZipFile zip, BackupReading.Contents c, String folder, String choice) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("folder", folder);
        if (c.damaged().containsKey(folder)) return done(r, "damaged", c.damaged().get(folder));
        if (SKIP.equals(choice)) return done(r, "skipped", "");
        try {
            stage(token, zip, folder, c.stories().get(folder));
        } catch (IOException | RuntimeException e) {
            dao.dropStaged(token, folder);
            return done(r, "failed", "It couldn't be unpacked, so it wasn't read back (" + e.getMessage() + ").");
        }
        faults.crash("staged");
        if (REPLACE.equals(choice) && stories.isStory(folder)) return replace(token, folder, r);
        try {
            String as = dao.taken(folder) ? dao.freeFolder(folder.substring(0, Math.min(folder.length(), 100)) + "-from-backup") : folder;
            dao.moveIn(token, folder, as);
            r.put("as", as);
            return done(r, "added", "");
        } catch (IOException | RuntimeException e) {
            dao.dropStaged(token, folder);
            return done(r, "failed", "It couldn't be moved in with the other stories (" + e.getMessage() + ").");
        }
    }

    private void stage(String token, ZipFile zip, String folder, List<ZipListing.Entry> entries) throws IOException {
        dao.dropStaged(token, folder);
        for (ZipListing.Entry e : entries) {
            String rel = ZipRules.inStory(e.name());
            if (rel.isEmpty() || rel.endsWith("/") || leftOut(rel)) continue;
            try (OutputStream out = dao.newStaged(token, folder, rel)) {
                Unpacking.copy(zip, e.name(), e.size(), out);
            }
        }
    }

    /** A lock, presence file or other name a backup never carries is not put back, wherever it is in the story. */
    private static boolean leftOut(String rel) {
        for (String part : rel.split("/")) if (WholeBackupDao.left(part)) return true;
        return false;
    }

    private Map<String, Object> replace(String token, String folder, Map<String, Object> r) {
        Path story = stories.path(folder);
        Turn turn;
        try {
            turn = turns.take(story, "Read a backup back");
        } catch (IOException e) {
            turn = new Turn(null, Map.of());
        }
        if (!turn.taken()) {
            dao.dropStaged(token, folder);
            return done(r, "busy", "It was being saved, so it wasn't replaced. Try again in a moment.");
        }
        try {
            try {
                keepCurrent(story);
                restores.markPutBack(dao.staged(token, folder));   // a page that opened the story before may not save over the one read back
            } catch (IOException | RuntimeException e) {
                dao.dropStaged(token, folder);
                return done(r, "failed", "The story here couldn't be kept in its backups first, so it wasn't replaced.");
            }
            if (!turns.hold(story, turn.token())) {
                dao.dropStaged(token, folder);
                return done(r, "busy", "Another save took the story's turn, so it wasn't replaced. Try again.");
            }
            try {
                dao.moveAside(token, folder);
            } catch (IOException | RuntimeException e) {
                dao.dropStaged(token, folder);
                return done(r, "failed", "The story here couldn't be moved aside, so it wasn't replaced. It wasn't changed.");
            }
            faults.crash("aside");
            try {
                dao.moveIn(token, folder, folder);
            } catch (IOException | RuntimeException e) {
                try {
                    dao.moveBack(token, folder);
                } catch (IOException back) {
                    return done(r, "failed", "It couldn't be put in place. The story that was here is safe beside the stories and comes back when Scriptorium next starts.");
                }
                dao.dropStaged(token, folder);
                return done(r, "failed", "It couldn't be put in place, so the story here was left as it was.");
            }
        } finally {
            turns.drop(story, turn.token());
        }
        r.put("as", folder);
        try {
            dao.settleOld(token, folder);
        } catch (IOException | RuntimeException e) {
            return done(r, "replaced", "The story that was here goes to the Trash when Scriptorium next starts.");
        }
        return done(r, "replaced", "The story that was here is in the Trash, and kept in its backups (before restore).");
    }

    /** As Restore does: the story as it is now goes into its own backups first (a folder copy, or one whole-story file of an older layout). */
    private void keepCurrent(Path story) throws IOException {
        backups.makeFolder(story);
        if (files.isSplit(story)) {
            if (!backups.folderCopy(story, "-before-restore")) throw new IOException("copy failed");
            return;
        }
        String text = files.wholeText(story);
        if (text == null) text = dao.dataText(story.getFileName().toString());
        if (text == null) return;
        backups.keepWhole(story, text, "-before-restore");
        backups.trimWhole(story);
    }

    /** At start, and before each read: stories moved aside come back where nothing took their place, else go to the Trash; half-made ones go. */
    void repair() {
        for (String token : dao.readings()) {
            for (String folder : dao.asides(token)) {
                try {
                    if (dao.taken(folder)) dao.settleOld(token, folder);
                    else {
                        dao.moveBack(token, folder);
                        turns.discard(stories.path(folder));   // (the turn it held when it was moved aside was this read's, which stopped)
                    }
                } catch (IOException | RuntimeException e) {
                    // (stays beside the stories, safe, until the next start)
                }
            }
            if (dao.asides(token).isEmpty()) dao.dropReading(token);
        }
    }

    void settings(ZipFile zip, BackupReading.Contents c, Map<String, Object> out) {
        if (c.settings().isEmpty() || c.settingsDamaged()) {
            out.put("settings", c.settings().isEmpty() ? "none" : "damaged");
            return;
        }
        try {
            for (ZipListing.Entry e : c.settings()) {
                String rel = e.name().substring(ZipRules.SETTINGS.length());
                byte[] data = Unpacking.small(zip, e.name(), e.size(), 4L << 20);
                if (data == null) continue;
                if (rel.equals("configs/server.json")) data = keepPort(data, dao.setting(rel));
                if (data != null) dao.writeSetting(rel, data);
            }
            out.put("settings", "read");
        } catch (IOException | RuntimeException e) {
            out.put("settings", "failed");
        }
    }

    /** The backup's server.json without a port of its own, and with this computer's port, if it has one. */
    static byte[] keepPort(byte[] incoming, byte[] current) {
        Map<String, Object> in = Json.object(new String(incoming, StandardCharsets.UTF_8));
        if (in == null) return null;
        in.remove("port");
        Map<String, Object> now = current == null ? null : Json.object(new String(current, StandardCharsets.UTF_8));
        if (now != null && now.containsKey("port")) in.put("port", now.get("port"));
        return Json.file(in).getBytes(StandardCharsets.UTF_8);
    }

    private static Map<String, Object> done(Map<String, Object> r, String what, String why) {
        r.putIfAbsent("as", "");
        r.put("done", what);
        r.put("why", why);
        return r;
    }
}
