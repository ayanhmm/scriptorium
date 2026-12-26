package scriptorium.web;

import com.sun.net.httpserver.HttpServer;
import scriptorium.config.Config;
import scriptorium.http.Http;
import scriptorium.util.Log;
import scriptorium.web.RequestExecutor.SlowRequests;
import testsupport.AppFolder;
import testsupport.Checks;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.atomic.AtomicLong;

/** Test group: slow_requests (A2). A request over the limit writes one line to the log file; under it, or with 0, none; a wrong value falls back to 1000. */
public final class SlowRequestsTest {
    private SlowRequestsTest() {}

    public static void run(Checks c) throws Exception {
        Path dir = AppFolder.scratch();
        try {
            AtomicLong now = new AtomicLong();
            Path logs = dir.resolve("logs");
            Log.toFolder(logs);
            SlowRequests slow = new SlowRequests(1000, now::get);
            long t = slow.start();
            now.addAndGet(1532L * 1_000_000);
            slow.ended(t, "GET", "/api/stories", 200);
            t = slow.start();
            now.addAndGet(999L * 1_000_000);
            slow.ended(t, "GET", "/api/stories/x", 200);
            SlowRequests off = new SlowRequests(0, now::get);
            t = off.start();
            now.addAndGet(60_000L * 1_000_000);
            off.ended(t, "GET", "/api/off", 200);
            String secret = "s3cr3t-link-value";
            String text = read(logs);
            c.check("a request over the limit writes one line, with the method, the path, the time and the code", count(text, "Slow: GET /api/stories 1532 ms (200)") == 1, text);
            c.check("a request under the limit writes none", !text.contains("/api/stories/x"), text);
            c.check("0 switches it off", !text.contains("/api/off"), text);

            // through the real request handling: a refused request (another host) and one that ends in an error are timed too
            AtomicLong clock = new AtomicLong();
            RequestExecutor ex = new RequestExecutor(null, new RateLimit(0, 0), new SlowRequests(1000, () -> clock.addAndGet(2000L * 1_000_000)));
            HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            server.createContext("/", e -> ex.handle(new Http(e)));
            server.start();
            int port = server.getAddress().getPort();
            try {
                ask(port, "GET /api/broken?t=" + secret + " HTTP/1.1\r\nHost: 127.0.0.1:" + port + "\r\nConnection: close\r\n\r\n");
                ask(port, "GET /api/elsewhere?t=" + secret + " HTTP/1.1\r\nHost: evil.example\r\nConnection: close\r\n\r\n");
            } finally {
                server.stop(0);
            }
            text = read(logs);
            c.check("a request that ends in an error is timed and logged", text.contains("Slow: GET /api/broken 2000 ms (500)"), text);
            c.check("a refused request is timed and logged", text.contains("Slow: GET /api/elsewhere 2000 ms (403)"), text);
            c.check("no line holds the query or the secret", !text.contains(secret) && !text.contains("?t="), text);
            Log.terminalOnly();
            c.check("the slow lines go to the log file only, never the terminal", Files.readString(Path.of("src/main/java/scriptorium/web/RequestExecutor.java")).contains("Log.fileOnly(\"Slow: "));

            Path lib = dir.resolve("lib");
            Files.createDirectories(lib.resolve(".settings/configs"));
            Config built = new Config(AppFolder.HOME, lib, dir.resolve("none.txt"));
            c.check("the limit is slowRequestMs in server.json, 1000 by default", built.slowRequestMs == SlowRequests.DEFAULT_MS && SlowRequests.DEFAULT_MS == 1000, built.slowRequestMs);
            Files.writeString(lib.resolve(".settings/configs/server.json"), "{\"slowRequestMs\": 250}");
            c.check("the owner can change it in .settings/configs/server.json", new Config(AppFolder.HOME, lib, dir.resolve("none.txt")).slowRequestMs == 250);
            Files.writeString(lib.resolve(".settings/configs/server.json"), "{\"slowRequestMs\": 0}");
            c.check("0 is kept (off)", new Config(AppFolder.HOME, lib, dir.resolve("none.txt")).slowRequestMs == 0);
            Files.writeString(lib.resolve(".settings/configs/server.json"), "{\"slowRequestMs\": \"soon\"}");
            Config wrong = new Config(AppFolder.HOME, lib, dir.resolve("none.txt"));
            c.check("a wrong value is named and the default used", wrong.slowRequestMs == 1000 && wrong.notes.stream().anyMatch(n -> n.contains("slowRequestMs ignored")), wrong.notes);
        } finally {
            Log.terminalOnly();
            AppFolder.delete(dir);
        }
    }

    private static void ask(int port, String raw) throws IOException {
        try (Socket s = new Socket("127.0.0.1", port)) {
            s.getOutputStream().write(raw.getBytes(StandardCharsets.UTF_8));
            s.getOutputStream().flush();
            s.getInputStream().readAllBytes();
        }
    }

    private static String read(Path logs) throws IOException {
        Path f = logs.resolve(Log.FILE);
        return Files.exists(f) ? Files.readString(f) : "";
    }

    private static int count(String text, String part) {
        int n = 0;
        for (int i = text.indexOf(part); i >= 0; i = text.indexOf(part, i + 1)) n++;
        return n;
    }
}
