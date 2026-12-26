package scriptorium.start;

import testsupport.AppFolder;
import testsupport.Checks;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/** Test group: run_script. */
public final class RunScriptTest {
    private RunScriptTest() {}

    /**
     * run.sh looks at every source's content at each start. It must do that in one go: one program per file made starting
     * take a second once there were a hundred files. A stand-in shasum counts how often it is run.
     */
    public static void run(Checks c) throws Exception {
        windowsTemp(c);
        if (System.getProperty("os.name").startsWith("Windows")) return;   // (Windows has run.bat: the group windows_start)
        Path scratch = AppFolder.scratch();
        try {
            Path calls = scratch.resolve("calls"), stand = scratch.resolve("shasum");
            Files.writeString(stand, "#!/bin/bash\necho run >> '" + calls + "'\nexec /usr/bin/shasum \"$@\"\n");
            if (!stand.toFile().setExecutable(true)) throw new IllegalStateException("could not make the stand-in");
            ProcessBuilder b = new ProcessBuilder(AppFolder.HOME.resolve("run.sh").toString(), "--build-only").redirectErrorStream(true);
            b.environment().put("SCRIPTORIUM_CLASSES", scratch.resolve("classes").toString());
            b.environment().put("PATH", scratch + ":" + System.getenv("PATH"));
            Process p = b.start();
            String said = new String(p.getInputStream().readAllBytes());
            c.check("run.sh builds", p.waitFor() == 0, said);
            List<String> ran = Files.exists(calls) ? Files.readAllLines(calls) : List.of();
            c.check("it hashes all the sources in one go, not one program per file", !ran.isEmpty() && ran.size() <= 3, ran.size() + " runs");
            withoutShasum(c, scratch);
        } finally {
            AppFolder.delete(scratch);
        }
    }

    /**
     * src/test/run.sh once kept the -Djava.io.tmpdir option in a variable called TMP. On Windows TMP is the temporary folder
     * every program reads, so Java got the option text as its folder and every server group failed at its first scratch
     * folder. No line may set TMP, and on Windows Java keeps its own folder.
     */
    private static void windowsTemp(Checks c) throws IOException {
        List<String> lines = Files.readAllLines(AppFolder.HOME.resolve("src/test/run.sh"));
        int given = -1, made = -1, set = -1;
        for (int i = 0; i < lines.size(); i++) {
            String l = lines.get(i);
            if (l.contains("-Djava.io.tmpdir=")) given = i;
            if (l.contains("MINGW") && l.contains("TMPOPT=\"\"")) made = i;
            if (l.matches("\\s*(export\\s+)?TMP=.*") || l.contains("; TMP=")) set = i;
        }
        c.check("src/test/run.sh never sets TMP (Windows' temporary folder), and on Windows leaves Java its own", given > 0 && made > given && set < 0, lines.size() + " lines");
    }

    /** Git's bash on Windows and some Linuxes have sha256sum but no shasum: a PATH with only what run.sh needs, and a sha256sum of its own. */
    private static void withoutShasum(Checks c, Path scratch) throws IOException, InterruptedException {
        Path few = Files.createDirectories(scratch.resolve("few")), sum = few.resolve("sha256sum");
        for (String t : List.of("dirname", "basename", "find", "sort", "tr", "xargs", "cat", "mkdir", "mv", "rm", "head", "sed")) {
            Path at = Path.of("/usr/bin", t);
            Files.createSymbolicLink(few.resolve(t), Files.exists(at) ? at : Path.of("/bin", t));
        }
        Files.writeString(sum, "#!/bin/bash\nexec /usr/bin/shasum -a 256 \"$@\"\n");
        if (!sum.toFile().setExecutable(true)) throw new IllegalStateException("could not make the stand-in");
        List<String> said = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            ProcessBuilder b = new ProcessBuilder(AppFolder.HOME.resolve("run.sh").toString(), "--build-only").redirectErrorStream(true);
            b.environment().put("SCRIPTORIUM_CLASSES", scratch.resolve("classes few").toString());
            b.environment().put("JAVA_HOME", System.getProperty("java.home"));
            b.environment().put("PATH", few.toString());
            Process p = b.start();
            said.add(new String(p.getInputStream().readAllBytes()) + "exit " + p.waitFor());
        }
        c.check("with no shasum on the computer it builds with sha256sum, and only once", said.get(0).startsWith("Building") && said.get(0).endsWith("exit 0") && said.get(1).equals("exit 0"), said);
    }
}
