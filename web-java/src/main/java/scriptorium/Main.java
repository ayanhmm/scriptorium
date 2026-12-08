package scriptorium;

import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.concurrent.Executors;

/**
 * Scriptorium in Java: the stories screen, the story page and the website pages, served on this Mac only.
 *
 * <pre>
 *   ./run.sh                    build if needed, then start (prints the link with its secret)
 *   ./run.sh --open             …and open it in the browser
 *   java … scriptorium.Main [--port N] [--no-open] [--open] [--data-dir DIR]
 *   ./run.sh --list                         the stories (folder and title), then stop
 *   ./run.sh --viewable DIR [--story NAME]  a viewable application copy of each story (or one) in DIR, then stop
 * </pre>
 * The stories live in web-java/user-data/ (or --data-dir, or SCRIPTORIUM_DATA_DIR): one folder per story.
 */
public final class Main {
    private Main() {}

    public static void main(String[] args) throws Exception {
        Path home = Path.of(System.getProperty("scriptorium.home", ".")).toAbsolutePath().normalize();
        String dataDir = System.getenv("SCRIPTORIUM_DATA_DIR");
        int port = -1;
        boolean open = false, list = false;
        String viewable = null, only = null;
        for (int i = 0; i < args.length; i++) {
            switch (args[i]) {
                case "--port": port = Integer.parseInt(args[++i]); break;
                case "--data-dir": dataDir = args[++i]; break;
                case "--open": open = true; break;
                case "--no-open": open = false; break;
                case "--list": list = true; break;
                case "--viewable": viewable = args[++i]; break;
                case "--story": only = args[++i]; break;
                default:
                    System.err.println("Unknown option: " + args[i]);
                    System.exit(2);
            }
        }
        Path library = dataDir != null && !dataDir.isEmpty() ? Path.of(dataDir).toAbsolutePath().normalize() : home.resolve("user-data");
        Config cfg = new Config(home, library, home.resolve("settings.txt"));
        for (String n : cfg.notes) System.out.println("settings.txt: " + n);
        Files.createDirectories(library);
        App app = new App(cfg);
        if (list || viewable != null) {   // the command-line side: no server
            System.exit(commandLine(app, list, viewable, only));
        }

        int want = port >= 0 ? port : (cfg.port >= 0 ? cfg.port : Config.DEFAULT_PORT);
        HttpServer server = null;
        for (int p : want == 0 ? new int[] {0} : new int[] {want, 0}) {   // the port asked for, or any free one if it is busy
            try {
                server = HttpServer.create(new InetSocketAddress("127.0.0.1", p), 64);
                break;
            } catch (BindException e) {
                server = null;
            }
        }
        if (server == null) {
            System.err.println("Could not start the server (the port is busy).");
            System.exit(1);
        }
        byte[] secret = new byte[24];
        new SecureRandom().nextBytes(secret);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        server.createContext("/", ex -> app.handle(new Http(ex), token));
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();
        String url = "http://" + Http.SITE_HOST + ":" + server.getAddress().getPort() + "/?t=" + token;
        System.out.println("Scriptorium is running in your browser: " + url);
        System.out.println("It only answers this Mac. Press Ctrl+C here (or close this window) to stop it.");
        System.out.flush();
        if (open) {
            try {
                new ProcessBuilder("open", url).start();
            } catch (IOException e) {
                System.out.println("(Open the link above in your browser.)");
            }
        }
    }

    /** --list and --viewable: answers the exit code. */
    static int commandLine(App app, boolean list, String viewable, String only) throws IOException {
        java.util.List<java.util.Map<String, Object>> stories = app.lib.list();
        if (only != null) {
            if (!app.lib.isStory(only)) {
                System.out.println("No such story: " + only + " (see --list).");
                return 2;
            }
            stories = stories.stream().filter(m -> only.equals(m.get("folder"))).toList();
        }
        if (list) {
            for (java.util.Map<String, Object> m : stories) System.out.println(m.get("folder") + "\t" + m.get("title"));
            return 0;
        }
        if (stories.isEmpty()) {
            System.out.println("There are no stories yet.");
            return 1;
        }
        Path dir = Path.of(viewable).toAbsolutePath();
        Files.createDirectories(dir);
        for (java.util.Map<String, Object> m : stories) {
            String folder = (String) m.get("folder");
            Path story = app.lib.path(folder);
            Object data = Long.valueOf(4).equals(app.lib.layoutOf(story)) ? app.store.piecesForPage(story, false) : app.lib.readWhole(story);   // (a read-only copy can't read anything later: it gets everything)
            Path out = dir.resolve(folder + "-viewable.html");
            Disk.writeAtomic(out, app.pages.storyWith(data, null));
            System.out.println("Wrote " + out);
        }
        return 0;
    }
}
