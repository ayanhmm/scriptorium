package scriptorium;

import scriptorium.util.Log;
import scriptorium.addons.service.AddOnRegistry;
import scriptorium.config.Config;
import scriptorium.config.StorageRules;
import scriptorium.draft.service.DraftService;
import scriptorium.flags.service.FlagsService;
import scriptorium.guide.service.GuideService;
import scriptorium.history.service.BackupCopies;
import scriptorium.history.service.HistoryService;
import scriptorium.library.service.Cards;
import scriptorium.library.service.LibraryService;
import scriptorium.library.service.NewStories;
import scriptorium.library.service.Renaming;
import scriptorium.library.service.ShelfService;
import scriptorium.library.service.StoryFilesService;
import scriptorium.library.service.WholeStory;
import scriptorium.pages.service.PagesService;
import scriptorium.restore.service.RestoreService;
import scriptorium.saving.service.PieceReads;
import scriptorium.saving.service.PieceWrites;
import scriptorium.saving.service.SaveTurn;
import scriptorium.saving.service.SavingService;
import scriptorium.saving.service.SharedRequests;
import scriptorium.sharing.service.SharingService;
import scriptorium.store.dao.app.AddOnFolderDao;
import scriptorium.store.dao.BackupDao;
import scriptorium.store.dao.BackupReadDao;
import scriptorium.store.dao.CardDao;
import scriptorium.store.dao.DraftDao;
import scriptorium.store.dao.LockDao;
import scriptorium.store.dao.OldLayoutDao;
import scriptorium.store.dao.PieceDao;
import scriptorium.store.dao.PresenceDao;
import scriptorium.store.dao.RestoreDao;
import scriptorium.store.dao.app.FlagsDao;
import scriptorium.store.dao.app.GuideFilesDao;
import scriptorium.store.dao.app.SeedDao;
import scriptorium.store.dao.app.SiteFilesDao;
import scriptorium.store.dao.app.StaticFilesDao;
import scriptorium.store.dao.StoryDao;
import scriptorium.store.dao.StoryFolderDao;
import scriptorium.store.dao.SyncCopyDao;
import scriptorium.store.dao.VersionDao;
import scriptorium.story.check.StoryCheck;
import scriptorium.story.service.StoryReadingService;
import scriptorium.turns.service.LockTurns;
import scriptorium.util.ComputerUser;
import scriptorium.store.dao.backup.WholeBackupDao;
import scriptorium.web.Routes;
import scriptorium.wholebackup.service.WholeBackupService;
import scriptorium.website.service.WebsiteService;

import java.io.IOException;
import java.util.concurrent.CompletableFuture;

/** Builds the app's parts and hands each what it needs. The one place that knows how they fit together. */
final class App {
    final Routes.Parts parts;
    /** (item 30) The view of the add-on running on its own (cfg.tool), or null: the whole app, or no such add-on. */
    final String alone;

    App(Config cfg) throws IOException {
        CompletableFuture<String> writer = CompletableFuture.supplyAsync(ComputerUser::name);   // (Windows takes a second to say it: asked for while the rest is built)
        StorageRules rules = new StorageRules(cfg.storageRules);
        FlagsService flags = new FlagsService(new FlagsDao(cfg.defaults, cfg.library));
        AddOnRegistry addOns = new AddOnRegistry(new AddOnFolderDao(cfg.addOnsDir), flags);

        HistoryService history = new HistoryService(rules, new VersionDao(rules));
        BackupCopies backups = new BackupCopies(new BackupDao(rules));
        LockTurns turns = new LockTurns(rules, new LockDao(rules));
        SharingService sharing = new SharingService(rules, history, new PresenceDao(rules), new SyncCopyDao());

        StoryFolderDao folders = new StoryFolderDao(cfg.library);
        StoryDao storyDao = new StoryDao(rules);
        Cards cards = new Cards(folders, storyDao, new CardDao());
        StoryFilesService files = new StoryFilesService(storyDao, new WholeStory(storyDao, new OldLayoutDao()));
        NewStories newStories = new NewStories(rules, folders, storyDao, cards, files, new SeedDao(cfg.demoStory));
        LibraryService stories = new LibraryService(rules, folders, storyDao, cards, newStories, new Renaming(folders, storyDao, cards, files, history, backups));

        RestoreService restores = new RestoreService(stories, files, turns, backups, history, new BackupReadDao(rules), new RestoreDao(rules, cfg.library), rules.lockMs);
        PieceDao pieces = new PieceDao();
        SavingService saving = new SavingService(stories, turns, new SaveTurn(rules, stories, files, turns, backups, pieces, restores),
                new PieceWrites(rules, history, pieces), new PieceReads(rules, pieces), new SharedRequests(files, history, sharing), restores);

        StoryCheck.Limits limits = new StoryCheck.Limits(rules.maxScenes, rules.maxText, rules.maxNotes, rules.maxNoteText);
        DraftService drafts = new DraftService(stories, files, rules, restores, saving, new DraftDao(cfg.library), new StoryCheck(limits));

        stories.migrateOldest();   // one story kept directly in the stories folder (the layout before there were several) gets a folder of its own
        restores.repairAll();   // a restore the program stopped in the middle of is undone or finished, before any story is listed or opened
        WholeBackupService wholeBackups = new WholeBackupService(rules, stories, files, turns, backups, restores, new WholeBackupDao(cfg.library));
        wholeBackups.repairAll();   // a backup read back part way leaves no half story: one moved aside comes back, or goes to the Trash once replaced
        this.alone = cfg.tool.isEmpty() ? null : addOns.only(cfg.tool);
        addOns.start(new Host(rules, stories, files, addOns));
        flags.installed(addOns.installed());
        for (String n : addOns.notes()) Log.info("add-ons: " + n);
        PagesService pages = new PagesService(new StaticFilesDao(cfg.staticDir), addOns);
        WebsiteService website = new WebsiteService(new SiteFilesDao(cfg.staticDir), cfg.page, pages.aiGuide());

        this.parts = new Routes.Parts(flags, stories, files, new ShelfService(stories, files, turns), saving, history, pages, website, addOns, writer.join(), cfg.library.toString(), restores, new StoryReadingService(files, limits), drafts, new GuideService(new GuideFilesDao(cfg.guideDir)), wholeBackups);
    }
}
