package scriptorium.history.service;

import scriptorium.history.api.Backups;
import scriptorium.store.dao.BackupDao;

import java.io.IOException;
import java.nio.file.Path;

/** Backups of whole stories, in each story's backups folder. */
public final class BackupCopies implements Backups {
    private final BackupDao backups;

    public BackupCopies(BackupDao backups) { this.backups = backups; }

    @Override
    public boolean folderCopy(Path story, String tag) throws IOException { return backups.copyStory(story, tag); }

    @Override
    public void keepWhole(Path story, String text, String tag) throws IOException { backups.writeWhole(story, text, tag); }

    @Override
    public void trimWhole(Path story) { backups.trimWhole(story); }

    @Override
    public void makeFolder(Path story) throws IOException { backups.makeFolder(story); }
}
