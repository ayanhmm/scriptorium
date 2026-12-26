package scriptorium;

import scriptorium.flags.FlagsTest;
import scriptorium.layout.LayoutGuardTest;
import scriptorium.start.RunScriptTest;
import scriptorium.start.WindowsStartTest;
import scriptorium.store.WindowsFilesTest;
import scriptorium.story.StoryRulesTest;
import scriptorium.util.LogTest;
import scriptorium.util.WindowsWordsTest;
import scriptorium.web.ReadCountsTest;
import testsupport.Group;
import testsupport.Runner;

import java.util.LinkedHashMap;
import java.util.List;

/** Every Java test group. Run with src/test/run.sh java [group …]. */
public final class AllTests {
    private AllTests() {}

    public static void main(String[] args) {
        LinkedHashMap<String, Group> groups = new LinkedHashMap<>();
        groups.put("addon_start", scriptorium.start.AddonStartTest::run);
        groups.put("flags", FlagsTest::run);
        groups.put("layout_guard", LayoutGuardTest::run);
        groups.put("log", LogTest::run);
        groups.put("ratelimit", scriptorium.web.RateLimitTest::run);
        groups.put("configs", scriptorium.config.JsonSettingsTest::run);
        groups.put("slow_requests", scriptorium.web.SlowRequestsTest::run);
        groups.put("read_counts", ReadCountsTest::run);
        groups.put("run_script", RunScriptTest::run);
        groups.put("story_rules", StoryRulesTest::run);
        groups.put("windows_start", WindowsStartTest::run);
        groups.put("windows_words", WindowsWordsTest::run);
        groups.put("windows_files", WindowsFilesTest::run);
        groups.put("zip_rules", scriptorium.wholebackup.service.ZipRulesTest::run);
        Runner.run(groups, List.of(args));
    }
}
