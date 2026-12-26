package testsupport;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.ServerSocket;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The real server, started on a scratch stories folder and a free port; talks to it as a browser that opened the link.
 * {@link #start} starts it as the server checks always did (Python's Server in server_kit.py): with run.sh (run.bat on
 * Windows) on the classes the runner built, so SCRIPTORIUM_HEAP and SCRIPTORIUM_CLASS_LOG (the test maps' trace) are obeyed.
 */
public final class TestServer implements AutoCloseable {
    private static final Pattern LINK = Pattern.compile(":(\\d+)/\\?t=([\\w-]+)");
    private final Process process;
    private final StringBuilder said = new StringBuilder();
    /** The stories folder, and what it was started with (restart uses them again). */
    public final Path lib;
    private final Map<String, String> env;
    private final List<String> args;
    /** The port it really took, its secret, the link it printed, and the lines it printed up to that link. */
    public int port;
    public String token, link;
    public final List<String> lines = new ArrayList<>();

    /** As ReadCountsTest always started it: java directly, with the read counts on. */
    public TestServer(Path stories) throws IOException {
        this(direct(stories), stories, Map.of(), List.of());
    }

    private TestServer(ProcessBuilder b, Path lib, Map<String, String> env, List<String> args) throws IOException {
        this.lib = lib;
        this.env = env;
        this.args = args;
        b.redirectErrorStream(true);
        process = Sweep.keep(b.start());
        BufferedReader out = new BufferedReader(new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8));
        String line;
        while ((line = out.readLine()) != null) {
            lines.add(line);
            synchronized (said) { said.append(line).append('\n'); }
            Matcher m = LINK.matcher(line);
            if (m.find()) {
                port = Integer.parseInt(m.group(1));
                token = m.group(2);
                link = line.strip();
                Thread t = new Thread(() -> drain(out), "server output");
                t.setDaemon(true);
                t.start();
                return;
            }
        }
        process.destroy();
        throw new IOException("the server did not start: " + tail(said.toString()));
    }

    private static ProcessBuilder direct(Path stories) {
        ProcessBuilder b = new ProcessBuilder(Kit.JAVA, "-Dscriptorium.home=" + AppFolder.HOME, "-cp", Kit.CLASSES,
                "scriptorium.Main", "--port", "0", "--data-dir", stories.toString());
        b.environment().put("SCRIPTORIUM_WRITER", "Tester");
        b.environment().put("SCRIPTORIUM_COUNT_READS", "1");
        return b;
    }

    /** A new scratch stories folder, the checks' settings (SCRIPTORIUM_CHECKS=1). */
    public static TestServer start() throws IOException { return start(AppFolder.scratch(), Map.of()); }

    public static TestServer start(Path lib) throws IOException { return start(lib, Map.of()); }

    /** env: more variables, or ones changed ("" sets one empty). */
    public static TestServer start(Path lib, Map<String, String> env) throws IOException { return start(lib, env, 0, List.of()); }

    /** port: one asked for on purpose (0: a free one); args: more arguments after --port N --no-open. */
    public static TestServer start(Path lib, Map<String, String> env, int port, List<String> args) throws IOException {
        List<String> cmd = new ArrayList<>(Kit.starter());
        cmd.addAll(List.of("--port", String.valueOf(port == 0 ? freePort() : port), "--no-open"));
        cmd.addAll(args);
        ProcessBuilder b = new ProcessBuilder(cmd);
        Map<String, String> e = b.environment();
        e.put("SCRIPTORIUM_DATA_DIR", lib.toString());
        e.put("SCRIPTORIUM_CLASSES", Kit.CLASSES);
        e.put("SCRIPTORIUM_CHECKS", "1");
        e.putAll(env);
        // a set of add-ons of its own builds classes of its own: run.sh would otherwise build the shared classes again for it, under a server another
        // group is starting at that moment beside it (a class it had not loaded yet went missing)
        String adds = env.get("SCRIPTORIUM_ADDONS");
        if (adds != null && !adds.isEmpty() && !env.containsKey("SCRIPTORIUM_CLASSES"))
            e.put("SCRIPTORIUM_CLASSES", Kit.CLASSES + "-addons-" + Integer.toHexString(adds.hashCode()));
        Kit.traced(e);
        return new TestServer(b, lib, env, args);
    }

    /** The same server again (the same stories folder, variables and arguments) on a new free port: this one is stopped first. */
    public TestServer restart() throws IOException {
        close();
        return start(lib, env, 0, args);
    }

    public static int freePort() throws IOException {
        try (ServerSocket s = new ServerSocket(0, 1, java.net.InetAddress.getByName("127.0.0.1"))) {
            return s.getLocalPort();
        }
    }

    private void drain(BufferedReader out) {
        try {
            String line;
            while ((line = out.readLine()) != null) {
                synchronized (said) { said.append(line).append('\n'); }
            }
        } catch (IOException ended) {
            // (the server stopped)
        }
    }

    /** Everything it printed so far. */
    public String printed() {
        synchronized (said) { return said.toString(); }
    }

    public boolean running() { return process.isAlive(); }

    public Process process() { return process; }

    // ----- talking to it

    /** Any request. body: bytes, a String (UTF-8), a Map or List (JSON as Python's json.dumps), or null. cookie: send the secret; host: another Host header (null: 127.0.0.1). POST gets X-TL: 1 unless given. */
    public Answer req(String method, String path, Object body, Map<String, String> headers, boolean cookie, String host) throws IOException {
        Map<String, String> h = new LinkedHashMap<>(headers == null ? Map.of() : headers);
        if (cookie) h.put("Cookie", "tl" + port + "=" + token);
        if (host != null) h.put("Host", host);
        if (method.equals("POST")) h.putIfAbsent("X-TL", "1");
        return RawHttp.send(port, method, path, bytes(body), h);
    }

    public Answer req(String method, String path) throws IOException { return req(method, path, null, null, true, null); }

    public Answer req(String method, String path, Object body) throws IOException { return req(method, path, body, null, true, null); }

    public Answer req(String method, String path, Object body, Map<String, String> headers) throws IOException { return req(method, path, body, headers, true, null); }

    public Answer get(String path) throws IOException { return req("GET", path, null, null, true, null); }

    public Answer get(String path, Map<String, String> headers) throws IOException { return req("GET", path, null, headers, true, null); }

    public Answer getNoCookie(String path) throws IOException { return req("GET", path, null, null, false, null); }

    public Answer getHost(String path, String host) throws IOException { return req("GET", path, null, null, true, host); }

    /** POST, as the page sends it; read the answer with json() or text(). */
    public Answer post(String path, Object body) throws IOException { return req("POST", path, body, null, true, null); }

    public Answer post(String path, Object body, Map<String, String> headers) throws IOException { return req("POST", path, body, headers, true, null); }

    public Answer postNoCookie(String path, Object body) throws IOException { return req("POST", path, body, null, false, null); }

    /** GET when body is null, otherwise POST; answers the body's text. A reply that isn't 200 is a failure (ReadCountsTest). */
    public String ask(String path, String body) throws IOException {
        Answer a = body == null ? get(path) : post(path, body);
        if (a.status() != 200) throw new IOException(path + " answered " + a.status() + ": " + a.text());
        return a.text();
    }

    /** What the stories screen asks: {type, folder, title, demo} sent to its address (as server_kit.shelf). */
    public Answer shelf(Map<String, Object> m) throws IOException {
        String type = (String) m.get("type");
        String how = switch (type) { case "rename" -> "PUT"; case "delete" -> "DELETE"; default -> "POST"; };
        String end = type.equals("duplicate") ? "/copy" : "";
        String at = m.containsKey("folder") ? "/" + quote((String) m.get("folder")) : "";
        Map<String, Object> rest = new LinkedHashMap<>(m);
        rest.remove("type");
        rest.remove("folder");
        return req(how, "/api/stories" + at + end, PyJson.dumps(rest), Map.of("X-TL", "1"));
    }

    /** The saved versions of one file of a story (/history/). */
    public List<Object> versions(String folder, String path) throws IOException {
        Object v = get("/api/stories/" + quote(folder) + "/history/" + path).obj().get("versions");
        return v instanceof List<?> l ? new ArrayList<>(l) : new ArrayList<>();
    }

    /** A folder or file name as it goes into an address (as Python's urllib.parse.quote(x, safe="")). */
    public static String quote(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20").replace("*", "%2A").replace("%7E", "~");
    }

    /** As urllib.parse.quote(x): "/" kept. */
    public static String quotePath(String s) { return quote(s).replace("%2F", "/"); }

    static byte[] bytes(Object body) {
        if (body == null) return null;
        if (body instanceof byte[] b) return b;
        if (body instanceof String s) return s.getBytes(StandardCharsets.UTF_8);
        return PyJson.dumps(body).getBytes(StandardCharsets.UTF_8);
    }

    private static String tail(String s) { return s.length() > 800 ? s.substring(s.length() - 800) : s; }

    /** Stops it (on Windows run.bat starts Java as a program of its own, so the whole family goes) and waits until it has ended. */
    public void stop() { close(); }

    @Override
    public void close() { Kit.end(process); }
}
