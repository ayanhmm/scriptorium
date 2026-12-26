package scriptorium.story;

import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

/**
 * Test group: rules. The cases Java's story rules are held to (src/test/resources/rules/cases.jsonl) are still what the page's own
 * rules answer. When this fails, a rule was changed in the page: change it in Java too, and make the cases again (rules/README.md).
 */
public final class RulesTest {
    private RulesTest() {}

    public static void run(Checks c) throws Exception {
        Path tmp = Files.createTempDirectory(Kit.TMP_PREFIX);
        try {
            Path made = tmp.resolve("cases.jsonl");
            ProcessBuilder b = new ProcessBuilder("node", Kit.HOME.resolve("src/test/checks/rules/make-cases.mjs").toString(), made.toString());
            b.redirectOutput(ProcessBuilder.Redirect.DISCARD);
            Process p = b.start();
            String err = new String(p.getErrorStream().readAllBytes(), StandardCharsets.UTF_8);
            if (!p.waitFor(120, TimeUnit.SECONDS)) Kit.end(p);
            int code = p.isAlive() ? -1 : p.exitValue();
            c.check("the page's own rules run outside a browser" + (code == 0 ? "" : ": " + tail(err, 400)), code == 0);
            String kept = Kit.read(Kit.HOME.resolve("src/test/resources/rules/cases.jsonl"));
            String now = Files.isRegularFile(made) ? Kit.read(made) : null;
            c.check("the kept cases are what the page answers today", kept.replace("\r\n", "\n").equals(now));
        } finally {
            AppFolder.delete(tmp);
        }
    }

    /** s[-n:], counted in characters. */
    private static String tail(String s, int n) {
        int count = s.codePointCount(0, s.length());
        return count <= n ? s : s.substring(s.offsetByCodePoints(0, count - n));
    }

}
