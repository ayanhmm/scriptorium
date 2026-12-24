package testsupport;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The real server, started on a scratch stories folder and a free port; talks to it as a browser that opened the link. */
public final class TestServer implements AutoCloseable {
    private static final Pattern LINK = Pattern.compile(":(\\d+)/\\?t=([\\w-]+)");
    private final Process process;
    private final HttpClient client = HttpClient.newHttpClient();
    private int port;
    private String token;

    public TestServer(Path stories) throws IOException {
        ProcessBuilder b = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(),
                "-Dscriptorium.home=" + AppFolder.HOME, "-cp", System.getProperty("scriptorium.classes"),
                "scriptorium.Main", "--port", "0", "--data-dir", stories.toString());
        b.environment().put("SCRIPTORIUM_WRITER", "Tester");
        b.environment().put("SCRIPTORIUM_COUNT_READS", "1");
        b.redirectErrorStream(true);
        process = b.start();
        BufferedReader out = new BufferedReader(new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8));
        StringBuilder said = new StringBuilder();
        String line;
        while ((line = out.readLine()) != null) {
            said.append(line).append('\n');
            Matcher m = LINK.matcher(line);
            if (m.find()) {
                port = Integer.parseInt(m.group(1));
                token = m.group(2);
                return;
            }
        }
        throw new IOException("the server did not start: " + said);
    }

    /** GET when body is null, otherwise POST; answers the body's text. A reply that isn't 200 is a failure. */
    public String ask(String path, String body) throws IOException, InterruptedException {
        HttpRequest.Builder r = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .header("Cookie", "tl" + port + "=" + token).header("X-TL", "1");
        if (body != null) r.POST(HttpRequest.BodyPublishers.ofString(body));
        HttpResponse<String> a = client.send(r.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        if (a.statusCode() != 200) throw new IOException(path + " answered " + a.statusCode() + ": " + a.body());
        return a.body();
    }

    @Override
    public void close() {
        process.destroy();
        process.onExit().join();   // (Windows keeps a program's files until it has really ended, and the caller removes them next)
    }
}
