package scriptorium;

import scriptorium.config.Config;
import scriptorium.http.Http;
import scriptorium.web.RequestExecutor;
import scriptorium.web.Routes;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.nio.file.Files;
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
        Config cfg = Config.load(dataDir);
        for (String n : cfg.notes) System.out.println("settings.txt: " + n);
        Files.createDirectories(cfg.library);
        App app = new App(cfg);
        if (list || viewable != null) {   // the command-line side: no server
            System.exit(CommandLine.run(app.parts, list, viewable, only));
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
        RequestExecutor requests = new RequestExecutor(Routes.router(app.parts, token));
        server.createContext("/", ex -> requests.handle(new Http(ex)));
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
}
