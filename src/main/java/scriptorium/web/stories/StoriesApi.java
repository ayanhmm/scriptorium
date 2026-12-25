package scriptorium.web.stories;

import scriptorium.history.api.History;
import scriptorium.http.Http;
import scriptorium.http.Reply;
import scriptorium.http.Route;
import scriptorium.library.api.Stories;
import scriptorium.restore.api.Restores;
import scriptorium.story.api.StoryReading;
import scriptorium.story.api.StoryReading.Kind;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * Reading a story, an address for each thing in it: /api/stories, /api/stories/&lt;story&gt;, and under it chapters, scenes,
 * characters, belongings, locations, positions, connections, storylines, maps, settings, history and backups.
 */
public final class StoriesApi implements Route {
    private static final String AT = "/api/stories";
    private static final Reply NONE = Reply.error(404, "Not found.");

    private final Stories stories;
    private final StoryReading reading;
    private final History history;
    private final Restores restores;

    public StoriesApi(Stories stories, StoryReading reading, History history, Restores restores) {
        this.stories = stories;
        this.reading = reading;
        this.history = history;
        this.restores = restores;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.equals(AT) && !h.path.startsWith(AT + "/")) return false;
        List<String> parts = Arrays.stream(h.path.substring(AT.length()).split("/")).filter(p -> !p.isEmpty()).map(Http::decode).toList();
        Reply r;
        if (parts.isEmpty()) r = Reply.ok(Map.of("stories", stories.list()));
        else if (!stories.isStory(parts.get(0))) r = Reply.error(404, "No such story.");
        else {
            try {
                r = inStory(stories.path(parts.get(0)), parts.subList(1, parts.size()));
            } catch (StoryReading.Unreadable e) {
                r = Reply.error(500, e.getMessage());
            }
        }
        h.json(r.status(), r.body());
        return true;
    }

    private Reply inStory(Path story, List<String> parts) {
        String what = parts.isEmpty() ? "" : parts.get(0);
        return switch (what) {
            case "chapters" -> parts.size() == 1 ? Reply.ok(reading.chapters(story)) : parts.size() == 2 ? one(reading.chapter(story, parts.get(1))) : NONE;
            case "scenes" -> parts.size() == 1 ? Reply.ok(Map.of("scenes", reading.scenes(story))) : parts.size() == 3 ? one(reading.scene(story, parts.get(1), parts.get(2))) : NONE;
            case "characters" -> things(story, Kind.CHARACTER, parts);
            case "belongings" -> things(story, Kind.BELONGING, parts);
            case "locations" -> things(story, Kind.LOCATION, parts);
            case "history" -> history(story, parts.subList(1, parts.size()));
            default -> parts.size() > 1 ? NONE : whole(story, what);
        };
    }

    private Reply whole(Path story, String what) {
        return switch (what) {
            case "" -> Reply.ok(reading.overview(story));
            case "positions" -> Reply.ok(reading.positions(story));
            case "connections" -> Reply.ok(reading.connections(story));
            case "storylines" -> Reply.ok(Map.of("storylines", reading.storylines(story)));
            case "maps" -> Reply.ok(reading.maps(story));
            case "settings" -> Reply.ok(reading.settings(story));
            case "backups" -> Reply.ok(Map.of("backups", restores.backups(story)));
            default -> NONE;
        };
    }

    private Reply things(Path story, Kind kind, List<String> parts) {
        return parts.size() == 1 ? Reply.ok(reading.things(story, kind)) : parts.size() == 2 ? one(reading.thing(story, kind, parts.get(1))) : NONE;
    }

    /** /history/&lt;one of the story's files&gt; lists its kept versions; with a version's name after it, that version's text. */
    private Reply history(Path story, List<String> parts) {
        int file = parts.isEmpty() ? 0 : parts.get(0).equals("data.json") ? 1 : 2;   // (data.json is the one file in no folder)
        if (file == 0 || parts.size() < file || parts.size() > file + 1) return NONE;
        String rel = String.join("/", parts.subList(0, file));
        if (parts.size() == file) return Reply.ok(Map.of("versions", history.versionList(story, List.of(rel))));
        String text = history.version(story, rel, parts.get(file));
        return text == null ? NONE : Reply.ok(Map.of("text", text));
    }

    private static Reply one(Object found) { return found == null ? NONE : Reply.ok(found); }
}
