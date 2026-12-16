package scriptorium.store.dao;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;
import scriptorium.store.FileTrees;
import scriptorium.util.Times;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

/** A story's backups folder: whole stories as one file (data-&lt;time&gt;….json) or as a copy of the story's files (a folder). */
public final class BackupDao {
    private final StorageRules rules;

    public BackupDao(StorageRules rules) { this.rules = rules; }

    private static Path dir(Path story) { return story.resolve("backups"); }

    public void makeFolder(Path story) throws IOException { Files.createDirectories(dir(story)); }

    /**
     * A copy of the story as it is on disk now (data.json and every piece folder) in backups/data-&lt;time&gt;&lt;tag&gt;/: made here,
     * so no whole story has to travel from the page. A copy that fails part way is taken away.
     */
    public boolean copyStory(Path story, String tag) throws IOException {
        Path bdir = dir(story);
        String base = "data-" + Times.timeName() + tag;
        Path dest = Disk.freePath(bdir.resolve(base), n -> bdir.resolve(base + "-" + n));
        Disk.mkdirs(dest);
        try {
            Files.copy(story.resolve("data.json"), dest.resolve("data.json"), StandardCopyOption.COPY_ATTRIBUTES);
            for (String sub : rules.pieceDirs) if (Files.isDirectory(story.resolve(sub), LinkOption.NOFOLLOW_LINKS)) FileTrees.copyTree(story.resolve(sub), dest.resolve(sub));
        } catch (IOException e) {
            FileTrees.deleteTree(dest);   // a half copy is never left for Restore to offer
            return false;
        }
        FileTrees.keepNewest(bdir, rules.backupsKept, x -> x.startsWith("data-2") && Files.isDirectory(bdir.resolve(x)));   // the newest 60 folder copies (whole-story files are trimmed on their own)
        return true;
    }

    public void writeWhole(Path story, String text, String tag) throws IOException {
        Path bdir = dir(story);
        Disk.mkdirs(bdir);
        String base = "data-" + Times.timeName() + tag;
        Disk.writeNew(Disk.freePath(bdir.resolve(base + ".json"), n -> bdir.resolve(base + "-" + n + ".json")), text.getBytes(StandardCharsets.UTF_8));
    }

    /** The newest 60 whole-story files stay (review 2026-12-09 mac/web #26). */
    public void trimWhole(Path story) { FileTrees.keepNewest(dir(story), rules.backupsKept, n -> n.startsWith("data-2") && n.endsWith(".json")); }
}
