package scriptorium.history.service;

import scriptorium.config.StorageRules;
import scriptorium.history.api.History;
import scriptorium.store.dao.VersionDao;
import scriptorium.util.Fingerprints;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/** The kept versions of every story's files. */
public final class HistoryService implements History {
    private final String tombFp;
    private final VersionLog log;
    private final LostSaves lost;
    private final VersionList list;

    public HistoryService(StorageRules rules, VersionDao versions) {
        this.tombFp = Fingerprints.of(rules.removedMark.getBytes(StandardCharsets.UTF_8));
        this.log = new VersionLog(rules, versions);
        this.lost = new LostSaves(versions, log, tombFp);
        this.list = new VersionList(rules, versions, tombFp);
    }

    @Override
    public String tombFingerprint() { return tombFp; }

    @Override
    public List<String> parentsOf(byte[] data) { return log.parentsOf(data); }

    @Override
    public void log(Path story, String rel, byte[] data, String fp, List<String> parents) throws IOException { log.log(story, rel, data, fp, parents); }

    @Override
    public String keepUnlogged(Path story, String rel, byte[] data) throws IOException { return log.keepUnlogged(story, rel, data); }

    @Override
    public List<Map<String, Object>> lostSaves(Path story, String rel, byte[] current) { return lost.of(story, rel, current); }

    @Override
    public String newestKept(Path story, String rel, String fp) {
        return log.logged(story, rel).stream().filter(e -> e.fp().equals(fp)).map(VersionLog.Logged::name).max(Comparator.naturalOrder()).orElse(null);
    }

    @Override
    public List<Map<String, Object>> versionList(Path story, Object paths) { return list.of(story, paths); }

    @Override
    public String version(Path story, Object path, Object name) { return list.text(story, path, name); }
}
