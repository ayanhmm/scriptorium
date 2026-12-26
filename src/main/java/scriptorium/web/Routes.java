package scriptorium.web;

import scriptorium.addons.api.AddOnRoutes;
import scriptorium.draft.api.Drafts;
import scriptorium.flags.api.Flags;
import scriptorium.guide.api.Guide;
import scriptorium.history.api.History;
import scriptorium.library.api.Shelf;
import scriptorium.library.api.Stories;
import scriptorium.library.api.StoryFiles;
import scriptorium.link.api.SecretLink;
import scriptorium.pages.api.Pages;
import scriptorium.restore.api.Restores;
import scriptorium.saving.api.Saving;
import scriptorium.story.api.StoryReading;
import scriptorium.web.guide.GuideRoute;
import scriptorium.web.link.NewLinkRoute;
import scriptorium.web.link.SecretLinkRoute;
import scriptorium.web.backup.BackupRoute;
import scriptorium.web.stories.DraftsApi;
import scriptorium.web.stories.ShelfApi;
import scriptorium.web.stories.StoriesApi;
import scriptorium.web.stories.WindowApi;
import scriptorium.website.api.Website;
import scriptorium.wholebackup.api.WholeBackups;

import java.util.List;
import java.util.Map;
import java.util.function.Supplier;

/** Puts the routes together, in the order they are asked. */
public final class Routes {
    private Routes() {}

    /** Everything the routes call. writer: this computer's user; root: the stories folder, as the stories screen shows it. */
    public record Parts(Flags flags, Stories stories, StoryFiles storyFiles, Shelf shelf, Saving saving, History history, Pages pages, Website website, AddOnRoutes addOns, String writer, String root, Restores restores, StoryReading reading, Drafts drafts, Guide guide, WholeBackups wholeBackups) {}

    public static Router router(Parts p, SecretLink link) {
        DraftsApi drafts = new DraftsApi(p.stories(), p.drafts(), p.writer());   // (reads and changes)
        WindowApi window = new WindowApi(p.stories(), p.saving(), p.addOns());
        ShelfApi shelf = new ShelfApi(p.shelf());
        BackupRoute backup = new BackupRoute(p.wholeBackups());
        Supplier<Map<String, Object>> site = () -> Map.of("root", p.root(), "writer", p.writer(), "builtin", p.flags().builtIns());   // what Site Settings tells, on the guide's page too
        return new Router(link,
                List.of(new IconRoute(p.pages()), new SecretLinkRoute(link), new WebsiteRoute(p.website()), new AssetRoute(p.website())),
                List.of(new FlagsRoute(p.flags()), new StoriesScreenRoute(p.pages(), p.stories(), p.writer(), p.root(), p.flags()), new SettingsRoute(), new GuideRoute(p.guide(), p.pages(), p.website(), site), new StoryRoute(p.stories(), p.storyFiles(), p.pages(), p.writer(), p.root(), p.restores(), p.flags()), drafts, window, new StoriesApi(p.stories(), p.reading(), p.history(), p.restores()), backup),
                List.of(new FlagsRoute(p.flags()), drafts, window, shelf, new ViewableRoute(p.stories(), p.pages()), new TestRoute(p.stories(), p.saving()), backup, new NewLinkRoute(link)),
                List.of(drafts, window, shelf),
                List.of(backup.upload()),
                p.addOns(), p.website());
    }
}
