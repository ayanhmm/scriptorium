package scriptorium.addon.aiagents;

import scriptorium.config.StorageRules;
import scriptorium.store.Disk;
import scriptorium.store.Links;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * agent-suggestions/&lt;story folder&gt;/&lt;set&gt;/, beside the stories. Nothing is ever read through a shortcut
 * (review 2026-12-09 #21, mac/web #23).
 */
final class SuggestionDao {
    private final StorageRules rules;

    SuggestionDao(StorageRules rules) { this.rules = rules; }

    private Path dir(Path story) { return story.getParent().resolve(rules.suggestionsFolder).resolve(story.getFileName().toString()); }

    /** The names of this story's sets: each a folder with a data.json. */
    List<String> sets(Path story) {
        Path sd = dir(story);
        if (Links.isShortcut(sd) || Links.isShortcut(sd.getParent())) return List.of();   // (no folder on the way is a shortcut)
        return Disk.names(sd).stream().filter(n -> rules.suggestionSetName.matcher(n).matches() && !Links.isShortcut(sd.resolve(n)) && Disk.isFile(sd.resolve(n).resolve("data.json"))).toList();
    }

    boolean has(Path story, String set) {
        if (!rules.suggestionSetName.matcher(set).matches()) return false;
        Path base = dir(story).resolve(set);
        return !(Links.isShortcut(base.getParent()) || Links.isShortcut(base.getParent().getParent()) || Links.isShortcut(base)) && Disk.isFile(base.resolve("data.json"));
    }

    Map<String, Object> object(Path story, String set, String file) { return Disk.readObject(dir(story).resolve(set).resolve(file)); }

    long modified(Path story, String set) throws IOException { return Files.getLastModifiedTime(dir(story).resolve(set).resolve("data.json")).toMillis(); }

    /** data.json, about.json, and the JSON files in the set's piece folders. */
    List<String> fileNames(Path story, String set) {
        List<String> rels = new ArrayList<>(List.of("data.json", "about.json"));
        for (String sub : rules.pieceDirs) for (String n : Disk.names(dir(story).resolve(set).resolve(sub))) if (n.endsWith(".json")) rels.add(sub + "/" + n);
        return rels;
    }

    byte[] read(Path story, String set, String rel) { return Disk.readBytes(dir(story).resolve(set).resolve(rel)); }
}
