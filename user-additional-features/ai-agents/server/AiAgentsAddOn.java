package scriptorium.addon.aiagents;

import scriptorium.fields.StoryFields;
import scriptorium.addons.plugin.AddOnHost;
import scriptorium.addons.plugin.AddOnServer;
import scriptorium.config.StorageRules;
import scriptorium.util.Json;
import scriptorium.util.Replies;
import scriptorium.util.Texts;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The AI agents add-on's server part (built with the app by run.sh): what AI agents suggest for a story is kept beside
 * the stories, in agent-suggestions/&lt;story folder&gt;/&lt;set&gt;/ (never in the story), and the page lists and reads it with
 * two requests about a story: suggestions (this story's sets) and suggestion (one set's files). Nothing here writes.
 */
public final class AiAgentsAddOn implements AddOnServer {
    private static final Map<String, Object> TOO_LARGE = new LinkedHashMap<>();   // (a set over the limit: refused whole, never handed back cut short, review 2026-12-09 mac/web #40)

    private StorageRules rules;
    private SuggestionDao suggestions;

    @Override
    public void start(AddOnHost app) {
        this.rules = app.rules();
        this.suggestions = new SuggestionDao(rules);
    }

    @Override
    public Map<String, Object> call(Path story, String op, Map<String, Object> m) throws IOException {
        if ("suggestions".equals(op)) {
            Map<String, Object> r = Replies.ok();
            r.put("sets", sets(story));
            r.put("folder", story.getFileName().toString());
            return r;
        }
        if ("suggestion".equals(op)) {
            Map<String, Object> files = files(story, m.get("name"));
            if (files == TOO_LARGE) return Replies.no("error", "That set of suggestions is larger than 60 MB, which looks wrong, so it was not read.");
            if (files == null) return Replies.no("error", "There is no such set of suggestions.");
            Map<String, Object> r = Replies.ok();
            r.put("files", files);
            return r;
        }
        return null;
    }

    /** The sets of suggestions for this story: each a folder with a data.json (a whole story, or a story's own small files). Another story's are never listed. */
    private List<Map<String, Object>> sets(Path story) throws IOException {
        List<Map<String, Object>> out = new ArrayList<>();
        for (String n : suggestions.sets(story)) {
            Map<String, Object> d = suggestions.object(story, n, "data.json"), meta = d == null ? null : Json.map(d.get(StoryFields.META));
            Map<String, Object> about = suggestions.object(story, n, "about.json");
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("name", n);
            r.put("title", Texts.cut(meta != null && Json.truthy(meta.get("title")) ? String.valueOf(meta.get("title")) : "", 120));
            r.put("about", Texts.cut(about != null && Json.truthy(about.get("summary")) ? String.valueOf(about.get("summary")) : "", 2000));
            r.put("at", suggestions.modified(story, n));
            out.add(r);
        }
        return out;
    }

    /** One of this story's sets, as text: data.json (and about.json), and the story's small files if it holds them. Null if this story has no such set. */
    private Map<String, Object> files(Path story, Object name) {
        if (!(name instanceof String) || !suggestions.has(story, (String) name)) return null;
        Map<String, Object> files = new LinkedHashMap<>();
        long total = 0;
        for (String rel : suggestions.fileNames(story, (String) name)) {
            byte[] data = suggestions.read(story, (String) name, rel);
            if (data == null) continue;
            total += data.length;
            if (total > rules.maxSaveSize) return TOO_LARGE;
            files.put(rel, new String(data, StandardCharsets.UTF_8));
        }
        return files;
    }
}
