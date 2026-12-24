package scriptorium.store.dao;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;
import scriptorium.store.Links;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/** Finds the shortcuts (symbolic links, and Windows' junctions) in a story's folder. */
final class StoryLinks {
    private StoryLinks() {}

    static List<String> in(Path story, StorageRules rules) {
        List<String> out = new ArrayList<>();
        List<String> tops = new ArrayList<>(List.of("data.json", "card.json", rules.lockFile, rules.presenceFolder, "images", "versions", "backups"));
        for (String d : rules.pieceDirs) if (!tops.contains(d)) tops.add(d);
        for (String d : rules.oldPieceDirs) if (!tops.contains(d)) tops.add(d);
        for (String top : tops) {
            Path p = story.resolve(top);
            if (Links.isShortcut(p)) {
                out.add(top);
                continue;
            }
            if (top.equals("backups")) continue;   // (each backup is checked when it is restored, never written through: review 2026-12-09 mac/web #25)
            if (top.equals("versions")) {
                inVersions(p, out);
                continue;
            }
            if (Links.isFolder(p)) walk(story, p, out);
        }
        return out;
    }

    /** versions/&lt;area&gt;/&lt;file&gt;/: only its folders can be written through (each version file is new, and read with no shortcut followed). */
    private static void inVersions(Path versions, List<String> out) {
        for (String a : Disk.names(versions)) {
            Path ap = versions.resolve(a);
            if (Links.isShortcut(ap)) {
                out.add("versions/" + a);
                continue;
            }
            for (String n : Disk.names(ap)) if (Links.isShortcut(ap.resolve(n))) out.add("versions/" + a + "/" + n);
        }
    }

    private static void walk(Path story, Path dir, List<String> out) {
        for (String n : Disk.names(dir)) {
            Path p = dir.resolve(n);
            if (Links.isShortcut(p)) out.add(Disk.inside(story, p));
            else if (Links.isFolder(p)) walk(story, p, out);
        }
    }
}
