package scriptorium;

import scriptorium.layout.LayoutGuardTest;
import scriptorium.start.RunScriptTest;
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
        groups.put("layout_guard", LayoutGuardTest::run);
        groups.put("read_counts", ReadCountsTest::run);
        groups.put("run_script", RunScriptTest::run);
        Runner.run(groups, List.of(args));
    }
}
