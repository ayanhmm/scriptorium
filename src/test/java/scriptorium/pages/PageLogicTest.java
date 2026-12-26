package scriptorium.pages;

import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/**
 * Test group: page_logic. Parts of the pages' scripts run under plain Node, without a browser (src/test/checks/page_logic/*.mjs,
 * with page_logic/fake-dom.mjs standing in for the page). Each script prints its checks as one line of JSON.
 */
public final class PageLogicTest {
    private PageLogicTest() {}

    public static void run(Checks c) throws Exception {
        Path dir = Kit.HOME.resolve("src/test/checks/page_logic");
        for (Path f : AppFolder.files(dir)) {
            String name = f.getFileName().toString();
            if (!f.getParent().equals(dir) || !name.endsWith(".mjs") || name.equals("fake-dom.mjs")) continue;
            Kit.Ran r = Kit.run(List.of("node", f.toString()), Map.of(), null, 120);
            String[] lines = r.out().strip().split("\n");
            Map<String, Object> found = Json.object(lines[lines.length - 1]);
            if (found == null) {
                String tail = r.out().length() > 400 ? r.out().substring(r.out().length() - 400) : r.out();
                c.check(name + ": it ran" + (tail.isEmpty() ? "" : ": " + tail), false);
                continue;
            }
            for (Map.Entry<String, Object> e : found.entrySet()) c.check(name + ": " + e.getKey(), Boolean.TRUE.equals(e.getValue()) || e.getValue() instanceof Number n && n.doubleValue() != 0);
        }
        // fake-dom.mjs finds the Scriptorium folder from its own place, also when that place has a space in it
        Path top = AppFolder.scratch().resolve("a folder with a space");
        Path copy = top.resolve("src/test/checks/page_logic/fake-dom.mjs");
        Files.createDirectories(copy.getParent());
        Files.copy(dir.resolve("fake-dom.mjs"), copy);
        String script = "import(process.argv[1]).then(m => console.log(m.ROOT))";
        Kit.Ran r = Kit.run(List.of("node", "--input-type=module", "-e", script, copy.toUri().toString()), Map.of(), null, 60);
        c.check("fake-dom.mjs finds the Scriptorium folder from a folder with a space in its name", r.out().strip().equals(top.toRealPath().toString()), r.out().strip());
        AppFolder.delete(top.getParent());
    }
}
