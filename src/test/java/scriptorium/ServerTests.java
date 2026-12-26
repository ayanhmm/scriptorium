package scriptorium;

import testsupport.Group;
import testsupport.Script;
import testsupport.ServerRunner;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.List;

/**
 * The server's checks: each group starts the real server on a scratch stories folder and a free port, talks to it the way
 * the pages do, and checks its answers and the files it leaves. Never touches user-data/.
 *
 *   src/test/run.sh server                 every group
 *   src/test/run.sh server basics library  only some groups
 *   src/test/run.sh server --changed       only the groups of the files changed since the checks last passed
 *   src/test/run.sh server --list          the groups
 *   src/test/run.sh server --files a b …   the groups test-map.json gives these files (--list only says which)
 *
 * One group a line below, as "groups.put(name, Class::method)": make_map.py and map_check.py read these lines as text.
 */
public final class ServerTests {
    private ServerTests() {}

    public static LinkedHashMap<String, Group> groups() {
        LinkedHashMap<String, Group> groups = new LinkedHashMap<>();
        groups.put("basics", scriptorium.library.BasicsTest::basics);
        groups.put("settings", scriptorium.library.BasicsTest::settings);
        groups.put("sources", scriptorium.library.BasicsTest::sources);
        groups.put("library", scriptorium.library.BasicsTest::library);
        groups.put("server", scriptorium.story.ServerScenarioTest::run);
        groups.put("edges", scriptorium.web.EdgesTest::run);
        groups.put("cli", scriptorium.start.CliTest::run);
        groups.put("website", scriptorium.website.WebsiteTest::run);
        groups.put("addons", scriptorium.addons.AddonsTest::run);
        groups.put("review", scriptorium.review.ReviewTest::review);
        groups.put("runner", scriptorium.runner.RunnerTest::run);
        groups.put("review2", scriptorium.review.ReviewTest::review2);
        groups.put("mac_web", scriptorium.older.OlderTest::macWeb);
        groups.put("maps", scriptorium.older.OlderTest::maps);
        groups.put("dec24", scriptorium.older.OlderTest::dec24);
        groups.put("windows", scriptorium.store.WindowsServerTest::run);
        groups.put("restore", scriptorium.restore.RestoreTest::run);
        groups.put("restore_repair", scriptorium.restore.RestoreRepairTest::run);
        groups.put("read_api", scriptorium.store.ReadApiTest::run);
        groups.put("pages", scriptorium.pages.PagesTest::run);
        groups.put("flags_api", scriptorium.flags.FlagsApiTest::run);
        groups.put("rules", scriptorium.story.RulesTest::run);
        groups.put("drafts", scriptorium.draft.DraftsTest::run);
        groups.put("window", scriptorium.saving.WindowTest::run);
        groups.put("log_server", scriptorium.util.LogServerTest::run);
        groups.put("etag", scriptorium.web.EtagTest::run);
        groups.put("test_map", Script.of("map_checks.py"));
        groups.put("page_logic", scriptorium.pages.PageLogicTest::run);
        groups.put("access", scriptorium.web.AccessTest::run);
        groups.put("guide", scriptorium.guide.GuideTest::guide);
        groups.put("guide_reader", scriptorium.guide.GuideTest::guideReader);
        groups.put("menus", scriptorium.pages.MenusTest::run);
        groups.put("backup", scriptorium.wholebackup.BackupTest::run);
        groups.put("limit", scriptorium.web.LimitTest::run);
        groups.put("link", scriptorium.link.SecretLinkTest::run);
        return groups;
    }

    public static void main(String[] args) throws IOException {
        ServerRunner.main(groups(), List.of(args));
    }
}
