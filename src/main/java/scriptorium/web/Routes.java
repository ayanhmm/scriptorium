package scriptorium.web;

import scriptorium.addons.api.AddOnRoutes;
import scriptorium.draft.api.Drafts;
import scriptorium.history.api.History;
import scriptorium.library.api.Shelf;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.pages.api.Pages;
import scriptorium.restore.api.Restores;
import scriptorium.saving.api.Saving;
import scriptorium.story.api.StoryReading;
import scriptorium.web.stories.DraftsApi;
import scriptorium.web.stories.StoriesApi;
import scriptorium.website.api.Website;

import java.util.List;

/** Puts the routes together, in the order they are asked. */
public final class Routes {
    private Routes() {}

    /** Everything the routes call. writer: this computer's user; root: the stories folder, as the stories screen shows it. */
    public record Parts(Stories stories, StoryFiles storyFiles, Shelf shelf, Saving saving, History history, Pages pages, Website website, AddOnRoutes addOns, String writer, String root, Restores restores, StoryReading reading, Drafts drafts) {}

    public static Router router(Parts p, String token) {
        DraftsApi drafts = new DraftsApi(p.stories(), p.drafts(), p.writer());   // (reads and changes)
        return new Router(token,
                List.of(new IconRoute(p.pages()), new SecretLinkRoute(token), new WebsiteRoute(p.website()), new AssetRoute(p.website())),
                List.of(new StoriesScreenRoute(p.pages(), p.stories(), p.writer(), p.root()), new StoryRoute(p.stories(), p.storyFiles(), p.pages(), p.writer(), p.root(), p.restores()), drafts, new StoriesApi(p.stories(), p.reading(), p.history(), p.restores())),
                List.of(drafts, new ShelfRoute(p.shelf()), new ViewableRoute(p.stories(), p.pages()), new SaveRoute(p.stories(), p.saving()), new HistoryRoute(p.stories(), p.history())),
                List.of(drafts),
                p.addOns(), p.website());
    }
}
