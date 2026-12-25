package scriptorium.config;

import scriptorium.util.Json;
import testsupport.Checks;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

/** Test group: configs. Settings as JSON: built-in files with an about line, the owner's own values, settings.txt still read, and the order between them. */
public final class JsonSettingsTest {
    private JsonSettingsTest() {}

    public static void run(Checks c) throws IOException {
        Path home = Path.of(System.getProperty("scriptorium.home", ".")).toAbsolutePath().normalize();
        Path configs = home.resolve("src/main/resources/configs");
        for (String f : JsonSettings.FILES.keySet()) {
            Map<String, Object> o = Json.object(Files.readString(configs.resolve(f)));
            c.check("#14 " + f + " is JSON with an about line and every setting it names", o != null && o.get("about") instanceof String
                    && o.keySet().containsAll(JsonSettings.FILES.get(f)), f);
        }
        Map<String, Object> server = Json.object(Files.readString(configs.resolve(JsonSettings.SERVER)));
        c.check("#14 the built-in port and limits are the ones the code falls back to", server != null && ((Number) server.get("port")).intValue() == Config.DEFAULT_PORT
                && ((Number) server.get("requestsPerMinute")).longValue() == scriptorium.web.RateLimit.DEFAULT_ALL || server == null);
        Path dir = Files.createTempDirectory("scriptorium-configs-check-");
        try {
            Path app = dir.resolve("app"), lib = dir.resolve("stories");
            Files.createDirectories(app.resolve("src/main/resources"));
            copy(configs, app.resolve("src/main/resources/configs"));
            Config none = new Config(app, lib, app.resolve("settings.txt"));
            c.check("#14 a new copy no longer makes a settings.txt", !Files.exists(app.resolve("settings.txt")));
            c.check("#14 with nothing set, the built-in values are used", none.port == Config.DEFAULT_PORT && none.requestsPerMinute == 100_000
                    && none.page.get("googleDriveApi").equals("https://www.googleapis.com/drive/v3/") && none.page.get("feedbackUrl").isEmpty() && none.notes.isEmpty(), none.notes);
            Files.writeString(app.resolve("settings.txt"), "port = 8100\nfeedbackUrl = https://example.org/old\ncontactEmail = someone@example.org\n");
            Config old = new Config(app, lib, app.resolve("settings.txt"));
            c.check("#14 an existing settings.txt keeps working", old.port == 8100 && old.page.get("feedbackUrl").equals("https://example.org/old"), old.page);
            String before = Files.readString(app.resolve("settings.txt"));
            Files.createDirectories(lib.resolve(".settings/configs"));
            Files.writeString(lib.resolve(".settings/configs/server.json"), "{\"port\": 8200, \"heavyRequestsPerMinute\": 0}");
            Files.writeString(lib.resolve(".settings/configs/addresses.json"), "{\"feedbackUrl\": \"https://example.org/new\", \"contactEmail\": \"not an email\", \"somethingElse\": 1}");
            Config own = new Config(app, lib, app.resolve("settings.txt"));
            Files.writeString(lib.resolve(".settings/configs/server.json"), "{\"logLevel\": \"error\"}");
            Config quiet = new Config(app, lib, app.resolve("settings.txt"));
            Files.writeString(lib.resolve(".settings/configs/server.json"), "{\"logLevel\": \"loud\"}");
            Config loud = new Config(app, lib, app.resolve("settings.txt"));
            c.check("#14 how much is logged is a setting; a word nobody knows is named and info used", quiet.logLevel.equals("error") && quiet.notes.stream().noneMatch(n -> n.contains("logLevel"))
                    && loud.logLevel.equals("info") && loud.notes.stream().anyMatch(n -> n.contains("logLevel ignored")), loud.notes);
            Files.writeString(lib.resolve(".settings/configs/server.json"), "\uFEFF{\"port\": 8300}");
            c.check("#14 a file a Windows editor saved with a mark in front is read", new Config(app, lib, app.resolve("settings.txt")).port == 8300);
            c.check("#14 the owner's JSON comes before settings.txt", own.port == 8200 && own.page.get("feedbackUrl").equals("https://example.org/new"), own.page);
            c.check("#14 what the owner's JSON leaves out still comes from settings.txt, then the built-in file", own.page.get("googleDriveUpload").startsWith("https://www.googleapis.com/") && own.heavyRequestsPerMinute == 0 && own.requestsPerMinute == 100_000);
            c.check("#14 a bad value in the owner's JSON is named and the next one used", own.page.get("contactEmail").equals("someone@example.org")
                    && own.notes.stream().anyMatch(n -> n.contains(".settings/configs/addresses.json") && n.contains("contactEmail ignored")), own.notes);
            c.check("#14 an unknown name in the owner's JSON is named in a note", own.notes.stream().anyMatch(n -> n.contains("somethingElse ignored")), own.notes);
            c.check("#14 settings.txt is never rewritten or deleted", Files.readString(app.resolve("settings.txt")).equals(before));
            Files.writeString(lib.resolve(".settings/configs/server.json"), "{ this is not json");
            Config broken = new Config(app, lib, app.resolve("settings.txt"));
            c.check("#14 a broken JSON file is named at start and the other values are used", broken.port == 8100
                    && broken.notes.stream().anyMatch(n -> n.contains(".settings/configs/server.json is not readable JSON")), broken.notes);
            Files.writeString(lib.resolve(".settings/configs/server.json"), "{\"port\": 99999}");
            Config badPort = new Config(app, lib, app.resolve("settings.txt"));
            c.check("#14 a port that is not a port is named and ignored", badPort.port == 8100 && badPort.notes.stream().anyMatch(n -> n.contains("port ignored")), badPort.notes);
        } finally {
            try (var s = Files.walk(dir)) {
                s.sorted(java.util.Comparator.reverseOrder()).forEach(f -> f.toFile().delete());
            }
        }
    }

    private static void copy(Path from, Path to) throws IOException {
        try (var s = Files.walk(from)) {
            for (Path f : (Iterable<Path>) s::iterator) {
                Path t = to.resolve(from.relativize(f).toString());
                if (Files.isDirectory(f)) Files.createDirectories(t);
                else Files.copy(f, t);
            }
        }
    }
}
