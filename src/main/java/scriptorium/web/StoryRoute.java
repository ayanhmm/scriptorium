package scriptorium.web;

import scriptorium.flags.api.Flags;
import scriptorium.http.Http;
import scriptorium.http.Route;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.pages.api.Pages;
import scriptorium.restore.api.Restores;
import scriptorium.util.Texts;

import java.io.IOException;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * A story's pages: /story/&lt;folder&gt;/&lt;view&gt;, one for each view. /story/&lt;folder&gt; goes on to the view chosen in
 * Site Settings, and an address from before the views had pages of their own (?view=) to that view's page.
 */
final class StoryRoute implements Route {
    private final Stories stories;
    private final StoryFiles files;
    private final Pages pages;
    private final String writer, root;
    private final Restores restores;
    private final Flags flags;

    StoryRoute(Stories stories, StoryFiles files, Pages pages, String writer, String root, Restores restores, Flags flags) {
        this.stories = stories;
        this.files = files;
        this.pages = pages;
        this.writer = writer;
        this.root = root;
        this.restores = restores;
        this.flags = flags;
    }

    @Override
    public boolean answer(Http h, String body) throws IOException {
        if (!h.path.startsWith("/story/")) return false;
        String[] at = h.path.substring("/story/".length()).split("/", 2);   // <folder>, <view>
        String folder = Http.decode(at[0]);
        if (!stories.isStory(folder)) {
            h.text(404, "No such story.");
            return true;
        }
        String view = at.length < 2 || at[1].isEmpty() ? h.query.get("view") : at[1];
        if (view == null) {
            h.html(200, pages.openStory(folder));
            return true;
        }
        if (at.length < 2 || !view.equals(at[1]) || !pages.views().contains(view)) {
            forward(h, "/story/" + Texts.quote(folder) + "/" + (pages.views().contains(view) ? view : pages.aloneView() != null ? pages.aloneView() : "chart"));   // (an add-on on its own: its view, whatever was asked)
            return true;
        }
        Path p = stories.path(folder);
        String restored = restores.mark(p);   // read before the story's files: a restore in between makes this page's first save refused, never the other way round
        if (Long.valueOf(4).equals(files.layoutOf(p))) {
            h.html(200, pages.storyPage(view, files.piecesForPage(p, true), serverSettings(folder, restored)));
            return true;
        }
        Map<String, Object> data = files.readWhole(p);   // an older layout: the whole story (the page checks it, upgrades it, and splits it into pieces at its first save)
        Object v = data == null ? null : data.get("version");
        if (data == null || !(Long.valueOf(3).equals(v) || Long.valueOf(4).equals(v))) {
            h.text(500, "This story could not be opened: " + (data == null ? "its data.json is not a story file" : "this story file is from an older version"));
            return true;
        }
        h.html(200, pages.storyPage(view, data, serverSettings(folder, restored)));
        return true;
    }

    /** To this page, with the rest of what the address says (what is open there). */
    private static void forward(Http h, String to) throws IOException {
        StringBuilder rest = new StringBuilder();
        h.query.forEach((k, v) -> {
            if (!k.equals("view")) rest.append(rest.length() == 0 ? "?" : "&").append(Texts.quote(k)).append('=').append(Texts.quote(v));
        });
        h.send(302, new byte[0], "text/plain", Map.of("Location", to + rest));
    }

    /** What the story page needs to talk to this server. */
    private Map<String, Object> serverSettings(String folder, String restored) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("story", folder);
        c.put("img", "/img/" + Texts.quote(folder) + "/");
        c.put("writer", writer);
        c.put("root", root);   // the stories folder, which Site Settings tells
        c.put("restored", restored);   // sent back with each save: a page that opened the story before its last restore may not save over it
        c.put("off", flags.off());   // the add-ons turned off here: their places say so
        c.put("builtin", flags.builtIns());   // the app's own parts this copy allows (developer-tools: Site Settings > Developer tools)
        return c;
    }
}
