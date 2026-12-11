package scriptorium.sharing.service;

import scriptorium.config.StorageRules;
import scriptorium.history.api.History;
import scriptorium.sharing.api.Sharing;
import scriptorium.store.dao.PresenceDao;
import scriptorium.store.dao.SyncCopyDao;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** Presence and conflicted copies. */
public final class SharingService implements Sharing {
    private final Presence presence;
    private final SyncCopies copies;
    private final SyncCopyDao files;

    public SharingService(StorageRules rules, History history, PresenceDao presenceFiles, SyncCopyDao files) {
        this.presence = new Presence(rules, presenceFiles);
        this.copies = new SyncCopies(rules, history, files);
        this.files = files;
    }

    @Override
    public List<Map<String, Object>> presence(Path story, Object me, boolean leave) throws IOException { return presence.of(story, me, leave); }

    @Override
    public List<Map<String, Object>> syncCopies(Path story) { return copies.of(story); }

    @Override
    public String originalOf(Object copy) { return copies.originalOf(copy); }

    @Override
    public byte[] readCopy(Path story, String copy) { return files.read(story, copy); }

    @Override
    public void removeCopy(Path story, String copy) {
        try {
            files.delete(story, copy);
        } catch (IOException ignored) {
            // (copyThere says so)
        }
    }

    @Override
    public boolean copyThere(Path story, String copy) { return files.exists(story, copy); }
}
