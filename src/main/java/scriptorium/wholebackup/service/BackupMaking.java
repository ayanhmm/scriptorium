package scriptorium.wholebackup.service;

import scriptorium.library.api.Stories;
import scriptorium.store.dao.backup.WholeBackupDao;
import scriptorium.store.dao.backup.ZipListing;
import scriptorium.turns.api.Turn;
import scriptorium.turns.api.Turns;
import scriptorium.util.Json;
import scriptorium.util.Replies;
import scriptorium.util.Times;

import java.io.BufferedOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.attribute.FileTime;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;
import java.util.zip.ZipOutputStream;

/**
 * Back up everything: one zip, written a file at a time (a large library is never held in memory) to name.part; each story
 * read while it holds its save turn, so no save changes it half way; then the zip is read through and checked, and only
 * then given its name. Left out: dot files (the lock, presence, restore folders), temporary files, logs, shortcuts, the
 * secret (never on disk) and, when asked, the old versions.
 */
final class BackupMaking {
    static final String BUSY = "It was being saved the whole time, so it isn't in this backup. Back up again in a moment.";
    private static final long RENEW_MS = 4000;

    private final Stories stories;
    private final Turns turns;
    private final WholeBackupDao dao;
    private final Faults faults;

    BackupMaking(Stories stories, Turns turns, WholeBackupDao dao, Faults faults) {
        this.stories = stories;
        this.turns = turns;
        this.dao = dao;
        this.faults = faults;
    }

    Map<String, Object> make(boolean oldVersions, boolean settings) {
        String name = freeName();
        List<Map<String, Object>> listed = new ArrayList<>(), skipped = new ArrayList<>();
        int files = 0;
        try {
            try (ZipOutputStream z = new ZipOutputStream(new BufferedOutputStream(dao.newPart(name), 1 << 16))) {
                for (Map<String, Object> s : stories.list()) {
                    String folder = (String) s.get("folder");
                    int n = story(z, folder, oldVersions);
                    if (n < 0) {
                        skipped.add(Map.of("folder", folder, "title", String.valueOf(s.get("title")), "why", BUSY));
                        continue;
                    }
                    files += n;
                    listed.add(Map.of("folder", folder, "title", String.valueOf(s.get("title")), "saved", iso((Long) s.get("modified")), "files", (long) n));
                    faults.crash("make");
                }
                if (settings) files += settings(z);
                Map<String, Object> manifest = new LinkedHashMap<>();
                manifest.put("app", "Scriptorium");
                manifest.put("v", 1L);
                manifest.put("made", Times.isoNow());
                manifest.put("oldVersions", oldVersions);
                manifest.put("settings", settings);
                manifest.put("stories", listed);
                manifest.put("skipped", skipped);
                z.putNextEntry(new ZipEntry(ZipRules.MANIFEST));
                z.write(Json.write(manifest).getBytes(StandardCharsets.UTF_8));
                z.closeEntry();
            }
            String bad = check(name, files + 1);
            if (bad != null) throw new IOException(bad);
            dao.finish(name, 3);
        } catch (IOException | RuntimeException e) {
            dao.dropPart(name);
            return Replies.no("error", "The backup couldn't be made, so none was kept (" + e.getMessage() + ").");
        }
        Map<String, Object> r = Replies.ok();
        r.put("name", name);
        r.put("size", sizeOf(name));
        r.put("stories", (long) listed.size());
        r.put("skipped", skipped);
        return r;
    }

    /** One story's files, read under its save turn; answers how many, or -1 when its turn could not be had. */
    private int story(ZipOutputStream z, String folder, boolean oldVersions) throws IOException {
        Turn turn = take(folder);
        if (turn == null) return -1;
        try {
            long renewed = System.currentTimeMillis();
            List<String> rels = dao.storyFiles(folder, oldVersions);
            for (String rel : rels) {
                ZipEntry e = new ZipEntry(ZipRules.STORIES + folder + "/" + rel);
                e.setLastModifiedTime(FileTime.fromMillis(dao.modified(folder, rel)));
                z.putNextEntry(e);
                try (InputStream in = dao.open(folder, rel)) {
                    in.transferTo(z);
                }
                z.closeEntry();
                if (System.currentTimeMillis() - renewed > RENEW_MS) {
                    if (!turns.hold(stories.path(folder), turn.token())) throw new IOException("another save took " + folder + "'s turn part way through");
                    renewed = System.currentTimeMillis();
                }
            }
            return rels.size();
        } finally {
            turns.drop(stories.path(folder), turn.token());
        }
    }

    /** The story's save turn, waited for up to about 5 seconds; null when a save kept it all that time. */
    private Turn take(String folder) throws IOException {
        for (int i = 0; i < 25; i++) {
            Turn t = turns.take(stories.path(folder), "Back up everything");
            if (t.taken()) return t;
            try {
                Thread.sleep(200);
            } catch (InterruptedException stop) {
                Thread.currentThread().interrupt();
                return null;
            }
        }
        return null;
    }

    private int settings(ZipOutputStream z) throws IOException {
        int n = 0;
        for (String rel : WholeBackupDao.SETTINGS) {
            byte[] data = dao.setting(rel);
            if (data == null) continue;
            if (rel.equals("configs/server.json")) data = withoutPort(data);
            if (data == null) continue;
            z.putNextEntry(new ZipEntry(ZipRules.SETTINGS + rel));
            z.write(data);
            z.closeEntry();
            n++;
        }
        return n;
    }

    /** server.json without its port: a backup never carries one (the computer it is read on has its own). Null when it isn't JSON. */
    static byte[] withoutPort(byte[] data) {
        Map<String, Object> o = Json.object(new String(data, StandardCharsets.UTF_8));
        if (o == null) return null;
        o.remove("port");
        return Json.file(o).getBytes(StandardCharsets.UTF_8);
    }

    /** The zip as written: its list has every file, each one unpacks with the right checksum, and its own list is JSON. */
    private String check(String name, int files) {
        try {
            List<ZipListing.Entry> entries = ZipListing.read(dao.part(name), Long.MAX_VALUE);
            if (entries.size() != files) return "the zip holds " + entries.size() + " files, not " + files;
            try (ZipFile zip = new ZipFile(dao.part(name).toFile(), StandardCharsets.UTF_8)) {
                for (ZipListing.Entry e : entries) Unpacking.copy(zip, e.name(), e.size(), null);
                ZipEntry m = zip.getEntry(ZipRules.MANIFEST);
                byte[] text = m == null ? null : Unpacking.small(zip, ZipRules.MANIFEST, m.getSize(), 64L << 20);
                if (text == null || Json.object(new String(text, StandardCharsets.UTF_8)) == null) return "its list of stories couldn't be read back";
            }
            return null;
        } catch (IOException e) {
            return "it couldn't be read back: " + e.getMessage();
        }
    }

    private String freeName() {
        String base = "scriptorium-backup-" + Times.timeName();
        String name = base + ".zip";
        for (int n = 2; dao.madeFile(name) != null; n++) name = base + "-" + n + ".zip";
        return name;
    }

    private long sizeOf(String name) {
        try {
            return java.nio.file.Files.size(dao.madeFile(name));
        } catch (IOException | RuntimeException e) {
            return 0;
        }
    }

    private static String iso(Long ms) {
        return ms == null ? "" : LocalDateTime.ofInstant(Instant.ofEpochMilli(ms), ZoneId.systemDefault()).format(java.time.format.DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss"));
    }
}
