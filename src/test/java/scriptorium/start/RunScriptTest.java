package scriptorium.start;

import testsupport.AppFolder;
import testsupport.Checks;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

/** Test group: run_script. */
public final class RunScriptTest {
    private RunScriptTest() {}

    /**
     * run.sh looks at every source's content at each start. It must do that in one go: one program per file made starting
     * take a second once there were a hundred files. A stand-in shasum counts how often it is run.
     */
    public static void run(Checks c) throws Exception {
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
        } finally {
            AppFolder.delete(scratch);
        }
    }
}
