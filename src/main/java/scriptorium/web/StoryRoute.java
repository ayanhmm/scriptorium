package scriptorium.web;

import scriptorium.http.Http;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.pages.api.Pages;
import scriptorium.util.Texts;

import java.io.IOException;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/** A story's page: /story/&lt;folder&gt;. */
final class StoryRoute implements Route {
    private final Stories stories;
    private final StoryFiles files;
    private final Pages pages;
    private final String writer;

    StoryRoute(Stories stories, StoryFiles files, Pages pages, String writer) {
        this.stories = stories;
        this.files = files;
        this.pages = pages;
        this.writer = writer;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.startsWith("/story/")) return false;
        String folder = Named.story(stories, h, "/story/");
        if (folder == null) {
            h.text(404, "No such story.");
            return true;
        }
        Path p = stories.path(folder);
        if (Long.valueOf(4).equals(files.layoutOf(p))) {
            h.html(200, pages.storyWith(files.piecesForPage(p, true), serverSettings(folder)));
            return true;
        }
        Map<String, Object> data = files.readWhole(p);   // an older layout: the whole story (the page checks it, upgrades it, and splits it into pieces at its first save)
        Object v = data == null ? null : data.get("version");
        if (data == null || !(Long.valueOf(3).equals(v) || Long.valueOf(4).equals(v))) {
            h.text(500, "This story could not be opened: " + (data == null ? "its data.json is not a story file" : "this story file is from an older version"));
            return true;
        }
        h.html(200, pages.storyWith(data, serverSettings(folder)));
        return true;
    }

    /** What the story page needs to talk to this server. */
    private Map<String, Object> serverSettings(String folder) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("story", folder);
        c.put("img", "/img/" + Texts.quote(folder) + "/");
        c.put("writer", writer);
        return c;
    }
}
