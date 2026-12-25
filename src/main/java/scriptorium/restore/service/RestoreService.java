package scriptorium.restore.service;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import scriptorium.history.api.Backups;
import scriptorium.history.api.History;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.restore.api.Restores;
import scriptorium.store.dao.BackupReadDao;
import scriptorium.store.dao.RestoreDao;
import scriptorium.turns.api.Turns;
import scriptorium.util.Replies;

/** Restore, put together: the list, the steps, the mark and the repair at start. */
public final class RestoreService implements Restores {
    private final BackupList list;
    private final RestoreSteps steps;
    private final RestoreRepair repair;
    private final RestoreDao dao;

    public RestoreService(Stories stories, StoryFiles files, Turns turns, Backups backups, History history, BackupReadDao reads, RestoreDao dao, long turnMs) {
        Faults faults = Faults.fromEnvironment();
        RestoreSwap swap = new RestoreSwap(dao, faults);
        RestoreFinish finish = new RestoreFinish(dao, history, stories, files);
        this.list = new BackupList(reads);
        this.steps = new RestoreSteps(files, turns, backups, reads, dao, list, swap, finish, faults);
        this.repair = new RestoreRepair(dao, stories, files, turns, swap, finish, turnMs);
        this.dao = dao;
    }

    @Override
    public List<Map<String, Object>> backups(Path story) { return list.of(story); }

    @Override
    public Map<String, Object> restore(String folder, Path story, Object name, Object writer) {
        try {
            return steps.restore(folder, story, name, writer);
        } catch (IOException | RuntimeException e) {
            return Replies.no("error", "The restore couldn't be done (" + e.getClass().getSimpleName() + ": " + e.getMessage() + ").");
        }
    }

    @Override
    public String mark(Path story) { return dao.mark(story); }

    @Override
    public void markPutBack(Path story) throws IOException { dao.writeMark(story, scriptorium.util.Times.utcTimeName() + "-" + scriptorium.util.Ids.hex(4)); }

    @Override
    public void repairAll() { repair.repairAll(); }
}
