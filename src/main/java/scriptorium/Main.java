package scriptorium;

import scriptorium.config.Config;
import scriptorium.http.Http;
import scriptorium.link.api.SecretLink;
import scriptorium.link.service.SecretLinkService;
import scriptorium.store.dao.app.SecretLinkDao;
import scriptorium.web.RateLimit;
import scriptorium.web.RequestExecutor;
import scriptorium.web.Routes;
import scriptorium.web.link.SecretLinkRoute;
import scriptorium.util.Computer;
import scriptorium.util.Log;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.util.concurrent.Executors;

/**
 * Scriptorium in Java: the stories screen, the story page and the website pages, served on this computer only.
 *
 * <pre>
 *   ./run.sh                    build if needed, then start (prints the link with its secret)
 *   ./run.sh --open             …and open it in the browser
 *   java … scriptorium.Main [--port N] [--no-open] [--open] [--data-dir DIR]
 *   ./run.sh --list                         the stories (folder and title), then stop
 *   ./run.sh --viewable DIR [--story NAME]  a viewable application copy of each story (or one) in DIR, then stop
 *   ./run.sh --tool ID                      one add-on on its own (SCRIPTORIUM_TOOL; its start.sh does this)
 * </pre>
 * On Windows: run.bat, with the same options.
 * The stories live in user-data/ (or --data-dir, or SCRIPTORIUM_DATA_DIR): one folder per story.
 */
public final class Main {
    private Main() {}

    public static void main(String[] args) throws Exception {
        String dataDir = System.getenv("SCRIPTORIUM_DATA_DIR");
        int port = -1;
        boolean open = false, list = false;
        String viewable = null, only = null, tool = null;
        for (int i = 0; i < args.length; i++) {
            switch (args[i]) {
                case "--port": port = portNumber(value(args, i++)); break;
                case "--data-dir": dataDir = value(args, i++); break;
                case "--open": open = true; break;
                case "--no-open": open = false; break;
                case "--list": list = true; break;
                case "--viewable": viewable = value(args, i++); break;
                case "--story": only = value(args, i++); break;
                case "--tool": tool = value(args, i++); break;
                default:
                    stop("Unknown option: " + args[i]);
            }
        }
        Config cfg;
        try {
            cfg = Config.load(dataDir, tool);
        } catch (IllegalArgumentException e) {
            stop(e.getMessage());
            return;
        }
        Files.createDirectories(cfg.library);
        Log.level(cfg.logLevel);
        if (!list && viewable == null) Log.toFolder(cfg.logs);   // the running server also keeps a log (the command line answers in the terminal only)
        for (String n : cfg.notes) Log.info(n);   // (each note names its file: settings.txt, .settings/configs/..., or the built-in one)
        App app = new App(cfg);
        if (!cfg.tool.isEmpty() && app.alone == null) {   // (item 30) an add-on on its own that is not here, or brings no view: said, and nothing starts
            Log.error("There is no add-on " + cfg.tool + " with a page of its own in " + cfg.addOnsDir + " (or it could not be loaded), so it can't run on its own.");
            System.exit(1);
        }
        if (app.alone != null) Log.info("Only " + cfg.tool + " (its stories and settings are in " + cfg.library + ")");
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
            Log.error("Could not start the server (the port is busy).");
            System.exit(1);
        }
        SecretLink link = new SecretLinkService(new SecretLinkDao(cfg.library));   // (the same as at the last start, until a new one is asked for)
        RequestExecutor requests = new RequestExecutor(Routes.router(app.parts, link), new RateLimit(
                cfg.requestsPerMinute >= 0 ? cfg.requestsPerMinute : RateLimit.DEFAULT_ALL,
                cfg.heavyRequestsPerMinute >= 0 ? cfg.heavyRequestsPerMinute : RateLimit.DEFAULT_HEAVY),
                new RequestExecutor.SlowRequests(cfg.slowRequestMs >= 0 ? cfg.slowRequestMs : RequestExecutor.SlowRequests.DEFAULT_MS));
        server.createContext("/", ex -> requests.handle(new Http(ex)));
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();
        String url = SecretLinkRoute.address(server.getAddress().getPort(), link.secret());
        Log.fileOnly("Scriptorium started on port " + server.getAddress().getPort() + ".");   // (the log never holds the secret link: it is printed below, to the terminal only)
        System.out.println("Scriptorium is running in your browser: " + url);
        System.out.println("It only answers this computer. Press Ctrl+C here (or close this window) to stop it.");
        System.out.flush();
        if (open) {
            try {
                Computer.openPage(url);
            } catch (IOException e) {
                System.out.println("(Open the link above in your browser.)");
            }
        }
    }

    /** What follows the option at args[i]. */
    private static String value(String[] args, int i) {
        if (i + 1 >= args.length || args[i + 1].startsWith("--")) stop(args[i] + " needs something after it (the README says how it is started)");
        return args[i + 1];
    }

    private static int portNumber(String v) {
        if (!v.matches("\\d{1,5}") || Integer.parseInt(v) > 65535) stop("--port needs a number from 0 to 65535, not " + v);
        return Integer.parseInt(v);
    }

    /** The command was not understood: said in one line, and the app does not start. */
    private static void stop(String why) {
        System.err.println(why);
        System.exit(2);
    }
}
