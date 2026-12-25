package scriptorium.flags;

import scriptorium.flags.service.FlagsService;
import scriptorium.store.dao.app.FlagsDao;
import testsupport.Checks;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** Test group: flags. */
public final class FlagsTest {
    private FlagsTest() {}

    public static void run(Checks c) throws IOException {
        Path tmp = Files.createTempDirectory("scriptorium-flags-"), configs = tmp.resolve("configs"), library = tmp.resolve("library");
        Files.createDirectories(configs.resolve("features"));
        Files.createDirectories(library);
        Files.writeString(configs.resolve("features").resolve("feature-flags.json"), "{\"addons\":{\"maps\":{\"allowed\":true,\"name\":\"Maps\"},\"pictures\":{\"allowed\":false}}}");
        FlagsService f = new FlagsService(new FlagsDao(configs, library));
        f.installed(List.of("maps", "pictures", "own-one"));
        c.check("what the settings file allows, or does not know, is on; what it forbids is off", f.on("maps") && f.on("own-one") && !f.on("pictures") && f.off().equals(List.of("pictures")));
        c.check("a part can be turned off", f.change(Map.of("id", "maps", "on", false)).status() == 200 && !f.on("maps"));
        c.check("a forbidden, missing or unclear switch is refused", f.change(Map.of("id", "pictures", "on", true)).status() == 403 && f.change(Map.of("id", "nothing", "on", true)).status() == 404
                && f.change(Map.of("id", "maps")).status() == 400 && f.change(null).status() == 400 && !f.on("pictures"));
        FlagsService again = new FlagsService(new FlagsDao(configs, library));
        again.installed(List.of("maps"));
        c.check("the switch is kept for the next start", !again.on("maps"));
        c.check("and can be turned back on", again.change(Map.of("id", "maps", "on", true)).status() == 200 && again.on("maps"));
        Files.writeString(library.resolve(".settings").resolve("feature-flags.json"), "not json");
        FlagsService damaged = new FlagsService(new FlagsDao(tmp.resolve("nowhere"), library));
        damaged.installed(List.of("maps"));
        c.check("with both files missing or damaged, everything is on", damaged.on("maps") && damaged.off().isEmpty());
        c.check("with the settings file missing, no built-in part is offered", damaged.builtIns().isEmpty());
        Files.writeString(configs.resolve("features").resolve("feature-flags.json"), "{\"builtin\":{\"developer-tools\":{\"allowed\":true},\"other\":{\"allowed\":false},\"unsaid\":{}}}");
        c.check("a built-in part is offered only when marked allowed: true", new FlagsService(new FlagsDao(configs, library)).builtIns().equals(List.of("developer-tools")));
        FlagsService shipped = new FlagsService(new FlagsDao(Path.of(System.getProperty("scriptorium.home", ".")).resolve("src/main/resources/configs"), library));
        c.check("the app ships with Developer tools allowed", shipped.builtIns().contains("developer-tools"));
    }
}
