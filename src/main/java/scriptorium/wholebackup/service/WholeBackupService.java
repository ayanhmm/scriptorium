package scriptorium.wholebackup.service;

import scriptorium.config.StorageRules;
import scriptorium.history.api.Backups;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.restore.api.Restores;
import scriptorium.store.dao.backup.WholeBackupDao;
import scriptorium.turns.api.Turns;
import scriptorium.util.Ids;
import scriptorium.util.Json;
import scriptorium.util.Replies;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.zip.ZipFile;
import scriptorium.wholebackup.api.WholeBackups;

/** Back up everything and Read a backup back, put together. One of them runs at a time. */
public final class WholeBackupService implements WholeBackups {
    private static final Pattern TOKEN = Pattern.compile("[0-9a-f]{16}"), MADE = Pattern.compile("scriptorium-backup-[0-9]{8}-[0-9]{6}(-[0-9]+)?\\.zip");
    private static final long HOUR_MS = 3_600_000;

    private final WholeBackupDao dao;
    private final BackupMaking making;
    private final BackupReading reading;
    private final BackupPutBack putBack;

    public WholeBackupService(StorageRules rules, Stories stories, StoryFiles files, Turns turns, Backups backups, Restores restores, WholeBackupDao dao) {
        Faults faults = Faults.fromEnvironment();
        this.dao = dao;
        this.making = new BackupMaking(stories, turns, dao, faults);
        this.reading = new BackupReading(new ZipRules(ZipRules.Limits.USUAL, rules.storyFolder, WholeBackupDao.SETTINGS));
        this.putBack = new BackupPutBack(stories, files, turns, backups, restores, dao, faults);
    }

    @Override
    public synchronized Map<String, Object> make(boolean oldVersions, boolean settings) { return making.make(oldVersions, settings); }

    @Override
    public Path made(Object name) { return name instanceof String && MADE.matcher((String) name).matches() ? dao.madeFile((String) name) : null; }

    @Override
    public synchronized Map<String, Object> receive(InputStream body, long length, long max) throws IOException {
        dao.cleanIncoming(HOUR_MS);
        if (length <= 0) return Replies.no("error", "Choose a backup file (a .zip made by Back up everything).");
        if (length > max) return Replies.no("error", "That file is too large to be a backup this can read back.");
        String token = Ids.hex(8);
        try (OutputStream out = dao.newIncoming(token)) {
            byte[] buf = new byte[1 << 16];
            long left = length;
            for (int r; left > 0 && (r = body.read(buf, 0, (int) Math.min(buf.length, left))) > 0; left -= r) out.write(buf, 0, r);
            if (left > 0) throw new IOException("the file stopped part way");
        } catch (IOException e) {
            dao.dropIncoming(token);
            throw e;
        }
        try (ZipFile zip = new ZipFile(dao.incomingFile(token).toFile(), StandardCharsets.UTF_8)) {
            BackupReading.Contents c = reading.examine(dao.incomingFile(token), zip);
            Map<String, Object> r = Replies.ok();
            r.put("token", token);
            r.put("made", c.manifest().get("made") instanceof String ? c.manifest().get("made") : "");
            r.put("oldVersions", Json.truthy(c.manifest().get("oldVersions")));
            r.put("settings", !c.settings().isEmpty() && !c.settingsDamaged());
            r.put("stories", BackupReading.preview(c, dao::taken));
            return r;
        } catch (IOException | RuntimeException e) {
            dao.dropIncoming(token);
            return Replies.no("error", "That backup can't be read back. " + (e instanceof BackupReading.Refused ? e.getMessage() : "It isn't a zip this can read."));
        }
    }

    @Override
    public synchronized Map<String, Object> readBack(Object token, Object choices, Object settings) {
        if (!(token instanceof String) || !TOKEN.matcher((String) token).matches() || dao.incomingFile((String) token) == null) return Replies.no("error", "That backup is no longer waiting here. Choose it again.");
        String t = (String) token;
        putBack.repair();
        Map<String, Object> picked = Json.map(choices) == null ? Map.of() : Json.map(choices);
        List<Map<String, Object>> done = new ArrayList<>();
        Map<String, Object> r = Replies.ok();
        try (ZipFile zip = new ZipFile(dao.incomingFile(t).toFile(), StandardCharsets.UTF_8)) {
            BackupReading.Contents c = reading.examine(dao.incomingFile(t), zip);
            for (String folder : c.stories().keySet()) {
                Object choice = picked.get(folder);
                done.add(putBack.story(t, zip, c, folder, choice instanceof String ? (String) choice : BackupPutBack.KEEP));
            }
            if (Json.truthy(settings)) putBack.settings(zip, c, r);
            else r.put("settings", "left");
        } catch (IOException | RuntimeException e) {
            return Replies.no("error", "That backup can't be read back. " + (e instanceof BackupReading.Refused ? e.getMessage() : "It isn't a zip this can read."));
        } finally {
            if (dao.asides(t).isEmpty()) dao.dropReading(t);
            dao.dropIncoming(t);
        }
        r.put("stories", done);
        return r;
    }

    @Override
    public synchronized void repairAll() {
        putBack.repair();
        dao.cleanIncoming(HOUR_MS);
        dao.dropParts();
    }
}
