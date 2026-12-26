package scriptorium.runner;

import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.Script;
import testsupport.ServerRunner;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Test group: runner. The two test runners themselves (review 2026-12-09 #7-#13): which checks a change selects, what they
 * record, where they build. The server's runner is testsupport/ServerRunner.java; the page's is still page_test.py, so its
 * checks run it in Python (PAGE below) and read back one line of JSON.
 */
public final class RunnerTest {
    private RunnerTest() {}

    /** What page_test.py's --changed picks when the page map or the test story changed, and where it builds. */
    private static final String PAGE = String.join("\n",
            "import importlib.util, json, sys, tempfile",
            "sys.path.insert(0, sys.argv[1] + '/src/test/checks')",
            "spec = importlib.util.spec_from_file_location('page_test_for_runner_checks', sys.argv[1] + '/src/test/checks/page_test.py')",
            "pt = importlib.util.module_from_spec(spec); sys.argv = ['x']; spec.loader.exec_module(pt)",
            "now = pt.source_files(); d = tempfile.mkdtemp(prefix='scriptorium-java-test-'); pt.LAST_PASS = d + '/page-last.json'",
            "json.dump(dict(now, **{'src/test/checks/page-map.json': 'older', 'static/page/README.md': 'older'}), open(pt.LAST_PASS, 'w'))",
            "try:",
            "    sel = pt.changed_selection(now); ok8 = sel[0] == ['src/test/checks/page-map.json', 'static/page/README.md'] and not sel[3]",
            "except Exception:",
            "    ok8 = False",
            "json.dump(dict(now, **{'src/test/checks/fixtures/salt-road.json': 'older', 'run.sh': 'older'}), open(pt.LAST_PASS, 'w'))",
            "sel = pt.changed_selection(now)",
            "ok13 = 'src/test/checks/fixtures/salt-road.json' in now and 'run.sh' in now and sel[3] is True",
            "print(json.dumps({'ok8': ok8, 'ok13': ok13, 'classes': pt.CLASSES}))");

    /** One of Java's own errors, as a group running out of memory meets (without a long trace in the run's output). */
    private static final class Broken extends Error {
        private static final long serialVersionUID = 1;
        Broken() { super("made up by the runner's checks", null, false, false); }
    }

    public static void run(Checks c) throws Exception {
        Map<String, Object> tm = Py.asMap(Py.asMap(Kit.load(Kit.HOME.resolve("src/test/checks/test-map.json"), Map.of())).get("files"));
        boolean all = true;
        for (String p : List.of("static/privacy.html", "static/landing.html", "static/404.html", "static/site.js")) {
            List<Object> hit = Kit.mapEntry(p, tm);
            all &= hit != null && hit.contains("website");
        }
        c.check("#7 a change to a website page selects the website checks (its own map entry wins over the static/ folder's)", all);
        Path saved = ServerRunner.lastPass, tmp = AppFolder.scratch();
        try {
            Map<String, Object> now = Kit.fingerprints(), was = new TreeMap<>(now);
            was.put("static/privacy.html", "an older version");
            ServerRunner.lastPass = tmp.resolve("last.json");
            Files.writeString(ServerRunner.lastPass, Json.write(was, false), StandardCharsets.UTF_8);
            ServerRunner.Pick p = ServerRunner.changedGroups(now, new HashSet<>(scriptorium.ServerTests.groups().keySet()));
            c.check("#7 and --changed runs them for that change", p.changed().equals(List.of("static/privacy.html")) && p.groups().contains("website") && !p.full());
        } finally {
            ServerRunner.lastPass = saved;
            AppFolder.delete(tmp);
        }
        Kit.Ran r = Kit.run(List.of(Script.python(), "-c", PAGE, Kit.HOME.toString()), Map.of(), null, 120);
        String[] lines = r.out().strip().split("\n");
        Map<String, Object> page = Json.object(lines[lines.length - 1]);
        if (page == null) page = Map.of();
        c.check("#8 editing the page map (an entry with nothing to run) selects nothing and doesn't crash", Boolean.TRUE.equals(page.get("ok8")), r.out());
        c.check("#13 a change to the test story or run.sh re-runs every page check", Boolean.TRUE.equals(page.get("ok13")));
        c.check("#9 the build folder is not one the clean-up sweeps", !Path.of(Kit.CLASSES).getFileName().toString().startsWith(Kit.TMP_PREFIX));
        c.check("#10 each runner builds into its own folder", page.get("classes") != null && !Path.of(Kit.CLASSES).equals(Path.of(String.valueOf(page.get("classes")))));
        String src = Kit.read("src/test/java/testsupport/ServerRunner.java") + Kit.read("src/test/checks/page_test.py");
        c.check("#11 a pass records the files as they were when the run began (fingerprinted before building)",
                src.contains("Map<String, Object> tested = Kit.fingerprints();   // the files as they are tested") && src.contains("recordPass(tested, changed, full)")
                        && src.contains("    tested = source_files()   # the files as they are tested") && src.contains("        now, last = tested, load_json"));
        boolean said;
        try {
            said = ServerRunner.one(x -> { throw new Broken(); }).checks().results().containsValue(false);
        } catch (Broken e) {
            said = false;
        }
        c.check("a group stopped by one of Java's own errors is a failure", said);
        c.check("a group beside the others that left no result is a failure, not passed with 0 checks", ServerRunner.ended(Map.of(), "x").checks().results().containsValue(false));
        Path spaced = AppFolder.scratch().resolve("a folder with spaces");
        try {
            Files.createDirectories(spaced);
            Kit.Ran list = Kit.run(List.of("bash", Kit.HOME.resolve("src/test/run.sh").toString(), "server", "--list"), Map.of("TMPDIR", spaced.toString()), null, 120);
            c.check("run.sh server starts when the temporary folder's path has spaces", list.out().contains("restore_repair"), list.out());
        } finally {
            AppFolder.delete(spaced.getParent());
        }
    }
}
