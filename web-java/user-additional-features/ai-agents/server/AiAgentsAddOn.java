package scriptorium;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The AI agents add-on's server part (built with the app by run.sh): what AI agents suggest for a story is kept beside
 * the stories, in agent-suggestions/&lt;story folder&gt;/&lt;set&gt;/ (never in the story), and the page lists and reads it with
 * two save-time requests: suggestions (this story's sets) and suggestion (one set's files). Nothing here writes.
 */
public final class AiAgentsAddOn implements AddOns.Server {
    private App app;

    @Override
    public void start(App app) { this.app = app; }

    @Override
    public Map<String, Object> call(Path story, String op, Map<String, Object> m) throws IOException {
        if ("suggestions".equals(op)) {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("ok", true);
            r.put("sets", suggestionSets(story));
            r.put("folder", story.getFileName().toString());
            return r;
        }
        if ("suggestion".equals(op)) {
            Map<String, Object> files = suggestionFiles(story, m.get("name"));
            Map<String, Object> r = new LinkedHashMap<>();
            if (files == null) {
                r.put("ok", false);
                r.put("error", "There is no such set of suggestions.");
            } else {
                r.put("ok", true);
                r.put("files", files);
            }
            return r;
        }
        return null;
    }

    private Path suggestionsDir(Path story) { return story.getParent().resolve(app.rules.suggestionsFolder).resolve(story.getFileName().toString()); }

    /** The sets of suggestions for this story: each a folder with a data.json (a whole story, or a story's own small files). Another story's are never listed. */
    List<Map<String, Object>> suggestionSets(Path story) throws IOException {
        Path sd = suggestionsDir(story);
        List<Map<String, Object>> out = new ArrayList<>();
        for (String n : Disk.names(sd)) {
            Path dj = sd.resolve(n).resolve("data.json");
            if (!app.rules.suggestionSetName.matcher(n).matches() || !Files.isRegularFile(dj)) continue;
            Map<String, Object> d = Disk.readObject(dj), meta = d == null ? null : Json.map(d.get("meta"));
            Map<String, Object> about = Disk.readObject(sd.resolve(n).resolve("about.json"));
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("name", n);
            r.put("title", Store.cut(meta != null && Json.truthy(meta.get("title")) ? String.valueOf(meta.get("title")) : "", 120));
            r.put("about", Store.cut(about != null && Json.truthy(about.get("summary")) ? String.valueOf(about.get("summary")) : "", 2000));
            r.put("at", Files.getLastModifiedTime(dj).toMillis());
            out.add(r);
        }
        return out;
    }

    /** One of this story's sets, as text: data.json (and about.json), and the story's small files if it holds them. Null if this story has no such set. */
    Map<String, Object> suggestionFiles(Path story, Object name) {
        if (!(name instanceof String) || !app.rules.suggestionSetName.matcher((String) name).matches()) return null;
        Path base = suggestionsDir(story).resolve((String) name);
        if (!Files.isRegularFile(base.resolve("data.json"))) return null;
        List<String> rels = new ArrayList<>(List.of("data.json", "about.json"));
        for (String sub : app.rules.pieceDirs) for (String n : Disk.names(base.resolve(sub))) if (n.endsWith(".json")) rels.add(sub + "/" + n);
        Map<String, Object> files = new LinkedHashMap<>();
        long total = 0;
        for (String rel : rels) {
            byte[] data = Disk.readBytes(base.resolve(rel));
            if (data == null) continue;
            total += data.length;
            if (total > app.rules.maxSaveSize) break;
            files.put(rel, new String(data, StandardCharsets.UTF_8));
        }
        return files;
    }
}
