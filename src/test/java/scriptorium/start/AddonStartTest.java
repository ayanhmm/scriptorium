package scriptorium.start;

import scriptorium.config.Config;
import scriptorium.util.Json;
import testsupport.AppFolder;
import testsupport.Checks;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Test group: addon_start (item 30). Maps, Connections, the scene board and the writing desk each start on their own with their
 * start.sh: Scriptorium as that one tool, on a free port, with its stories in the add-on's user-data/, all of them and
 * Scriptorium itself at the same time. Their start.bat files are checked as run.bat is (windows_start).
 */
public final class AddonStartTest {
    private AddonStartTest() {}

    /** Each add-on that starts on its own: folder, the view it shows, its port. */
    static final List<String[]> TOOLS = List.of(new String[] {"maps", "map", "7471"}, new String[] {"connections", "connections", "7472"},
            new String[] {"scene-board", "scenes", "7473"}, new String[] {"writing-desk", "writing", "7474"});
    private static final Pattern LINK = Pattern.compile(":(\\d+)/\\?t=([\\w-]+)");
    private static final Path HOME = AppFolder.HOME;

    public static void run(Checks c) throws Exception {
        files(c);
        config(c);
        if (System.getProperty("os.name").startsWith("Windows")) return;   // (start.bat on a real Windows: the Windows check)
        Path scratch = AppFolder.scratch();
        try {
            live(c, scratch);
        } finally {
            AppFolder.delete(scratch);
        }
    }

    /** The scripts are there, written for each add-on, the .bat files as Windows reads them, and the data stays out of git. */
    private static void files(Checks c) throws IOException {
        Path addons = HOME.resolve("user-additional-features");
        String sharedSh = Files.readString(addons.resolve("addon-start.sh")), sharedBat = Files.readString(addons.resolve("addon-start.bat"));
        c.check("addon-start.sh runs run.sh as one tool on the add-on's user-data/", sharedSh.contains("SCRIPTORIUM_TOOL=\"$1\" SCRIPTORIUM_DATA_DIR=\"$HERE/user-data\" exec \"$APP/run.sh\" --port \"$PORT\""), sharedSh);
        c.check("addon-start.bat does the same with run.bat", sharedBat.contains("set \"SCRIPTORIUM_TOOL=%ADDON%\"") && sharedBat.contains("set \"SCRIPTORIUM_DATA_DIR=%HERE%\\user-data\"")
                && sharedBat.contains("call \"%APP%\\run.bat\" --port %PORT% %OPEN%"), sharedBat);
        c.check("addon-start.bat has Windows' own line ends (it finds no label without them)", crlf(sharedBat));
        List<String> ports = new ArrayList<>();
        for (String[] t : TOOLS) {
            Path dir = addons.resolve(t[0]);
            String sh = Files.readString(dir.resolve("start.sh")), bat = Files.readString(dir.resolve("start.bat")), readme = Files.readString(dir.resolve("README.md"));
            c.check(t[0] + "/start.sh starts its own add-on on its own port", sh.contains(". \"$HERE/../addon-start.sh\" " + t[0] + " " + t[2] + " \"$@\"") && sh.contains("Put this folder directly in"), sh);
            c.check(t[0] + "/start.sh can be run as it is", dir.resolve("start.sh").toFile().canExecute() || System.getProperty("os.name").startsWith("Windows"));
            c.check(t[0] + "/start.bat starts the same add-on on the same port", bat.contains("call \"%~dp0..\\addon-start.bat\" " + t[0] + " " + t[2] + " \"%~dp0.\" %1"), bat);
            c.check(t[0] + "/start.bat has Windows' own line ends", crlf(bat));
            c.check(t[0] + "/README.md says how to start it on its own", readme.contains("./start.sh") && readme.contains("start.bat") && readme.contains("user-data/"));
            ports.add(t[2]);
        }
        c.check("each add-on has a port of its own, not Scriptorium's", ports.stream().distinct().count() == TOOLS.size() && !ports.contains(String.valueOf(Config.DEFAULT_PORT)), ports);
        c.check("git leaves every user-data/ out, the add-ons' too", Files.readAllLines(HOME.resolve(".gitignore")).contains("user-data/"));
    }

    private static boolean crlf(String t) { return t.contains("\r\n") && !t.replace("\r\n", "").contains("\n"); }

    /** SCRIPTORIUM_TOOL goes through Config: an add-on's id, or nothing; anything else stops the app with a reason. */
    private static void config(Checks c) throws Exception {
        Path scratch = AppFolder.scratch();
        try {
            Path app = scratch.resolve("app");
            AppFolder.copy(HOME.resolve("src/main/resources/configs"), app.resolve("src/main/resources/configs"));
            c.check("the whole app by default", new Config(app, scratch.resolve("s"), app.resolve("settings.txt")).tool.isEmpty());
            c.check("an add-on's id is taken", new Config(app, scratch.resolve("s"), app.resolve("settings.txt"), "scene-board").tool.equals("scene-board"));
            String why = "";
            try {
                new Config(app, scratch.resolve("s"), app.resolve("settings.txt"), "../maps");
            } catch (IllegalArgumentException e) {
                why = e.getMessage();
            }
            c.check("anything else is refused, with why", why.contains("needs an add-on's id"), why);
            Map<String, String> env = Map.of("SCRIPTORIUM_TOOL", "Maps!");
            String[] r = main(scratch.resolve("one"), env);
            c.check("Main stops on a bad SCRIPTORIUM_TOOL and says why", r[0].equals("2") && r[1].contains("needs an add-on's id"), r[1]);
            r = main(scratch.resolve("two"), Map.of(), "--tool", "no-such-tool");
            c.check("Main stops when no add-on has that id, and says so", r[0].equals("1") && r[1].contains("There is no add-on no-such-tool"), r[1]);
            r = main(scratch.resolve("three"), Map.of("SCRIPTORIUM_TOOL", "pictures"));
            c.check("an add-on with no page of its own can't run on its own", r[0].equals("1") && r[1].contains("There is no add-on pictures"), r[1]);
        } finally {
            AppFolder.delete(scratch);
        }
    }

    /** Runs Main to its end (it stops at once here): {exit code, what it said}. */
    private static String[] main(Path stories, Map<String, String> env, String... more) throws Exception {
        List<String> cmd = new ArrayList<>(List.of(Path.of(System.getProperty("java.home"), "bin", "java").toString(), "-Dscriptorium.home=" + HOME,
                "-cp", System.getProperty("scriptorium.classes"), "scriptorium.Main", "--port", "0", "--no-open", "--data-dir", stories.toString()));
        cmd.addAll(List.of(more));
        ProcessBuilder b = new ProcessBuilder(cmd).redirectErrorStream(true);
        b.environment().remove("SCRIPTORIUM_TOOL");
        b.environment().putAll(env);
        Process p = b.start();
        String said = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        if (!p.waitFor(60, TimeUnit.SECONDS)) {
            p.destroyForcibly();
            return new String[] {"still running", said};
        }
        return new String[] {String.valueOf(p.exitValue()), said};
    }

    /** One started tool: its process, port and secret. */
    private record Running(Process process, int port, String token, StringBuilder said) {}

    /**
     * Each start.sh as the owner runs it (NO_OPEN=1), on a copy of the app so nothing is written into the real add-on folders,
     * all four at once beside Scriptorium itself: each answers on a port of its own, opens on its tool with the example story,
     * lists only that tool, Save and Undo work, the story is written in its user-data/ in the same format, and it stops.
     */
    private static void live(Checks c, Path scratch) throws Exception {
        Path app = scratch.resolve("Scriptorium (a copy)"), classes = scratch.resolve("classes");
        for (String part : List.of("src/main", "static")) AppFolder.copy(HOME.resolve(part), app.resolve(part));
        for (String f : List.of("run.sh", "user-additional-features/addon-start.sh")) copyRunnable(HOME.resolve(f), app.resolve(f));
        for (Path d : Files.list(HOME.resolve("user-additional-features")).filter(Files::isDirectory).toList()) {
            for (Path f : AppFolder.files(d)) {
                String rel = AppFolder.inside(d, f);
                if (!rel.startsWith("user-data/")) copyRunnable(f, app.resolve("user-additional-features").resolve(d.getFileName().toString()).resolve(rel));
            }
        }
        Map<String, String> env = new LinkedHashMap<>(Map.of("NO_OPEN", "1", "SCRIPTORIUM_CLASSES", classes.toString(), "SCRIPTORIUM_WRITER", "Tester"));
        String built = run(new ProcessBuilder("bash", app.resolve("run.sh").toString(), "--build-only"), env);
        c.check("the copy builds", built.endsWith("exit 0"), built);
        List<Running> all = new ArrayList<>();
        try {
            Map<String, String> whole = new LinkedHashMap<>(env);
            whole.put("SCRIPTORIUM_DATA_DIR", scratch.resolve("scriptorium's own stories").toString());
            Running main = start(new ProcessBuilder("bash", app.resolve("run.sh").toString(), "--port", "0", "--no-open"), whole);
            all.add(main);
            List<Integer> ports = new ArrayList<>();
            for (String[] t : TOOLS) {
                Running r = start(new ProcessBuilder("bash", app.resolve("user-additional-features").resolve(t[0]).resolve("start.sh").toString(), String.valueOf(freePort())), env);
                all.add(r);
                ports.add(r.port());
            }
            c.check("Scriptorium and the four tools run at the same time, each on a port of its own", main.port() > 0 && ports.stream().distinct().count() == 4 && !ports.contains(main.port()) && !ports.contains(0), ports);
            for (int i = 0; i < TOOLS.size(); i++) tool(c, app, TOOLS.get(i), all.get(i + 1));
            String[] home = ask(main, "GET", "/", null);
            c.check("Scriptorium itself still has its stories screen and every view", home[0].equals("200") && home[1].contains("window.__LIB="), home[0]);
        } finally {
            for (Running r : all) stop(r);
        }
        for (Running r : all) c.check("stopped, its port is free again", ask(r, "GET", "/", null)[0].equals("gone"), r.port());
        Path deep = app.resolve("user-additional-features/kept/maps");
        copyRunnable(app.resolve("user-additional-features/maps/start.sh"), deep.resolve("start.sh"));
        String r = run(new ProcessBuilder("bash", deep.resolve("start.sh").toString()), env);
        c.check("a folder one level too deep is refused, and nothing starts", r.contains("Put this folder directly in Scriptorium/user-additional-features/") && r.endsWith("exit 1") && !Files.exists(deep.resolve("user-data")), r);
    }

    private static void tool(Checks c, Path app, String[] t, Running r) throws Exception {
        String name = t[0], view = t[1], story = "/story/example-story/";
        Path data = app.resolve("user-additional-features").resolve(name).resolve("user-data");
        String[] first = ask(r, "GET", "/", null);
        c.check(name + ": it opens on its tool with the example story", first[0].equals("302") && first[2].equals(story + view), first[0] + " " + first[2]);
        String[] page = ask(r, "GET", story + view, null);
        Matcher sv = Pattern.compile("var SERVER = (\\{.*?\\});\\s").matcher(page[1]);
        Map<String, Object> server = sv.find() ? Json.object(sv.group(1)) : null, views = server == null ? null : Json.map(server.get("views"));
        c.check(name + ": the page lists only that tool, and knows it runs alone", page[0].equals("200") && server != null && view.equals(server.get("tool"))
                && views != null && views.keySet().equals(java.util.Set.of(view)), sv.find(0) ? sv.group(1) : page[0]);
        String[] other = ask(r, "GET", story + (view.equals("chart") ? "table" : "chart"), null);
        c.check(name + ": another view's page goes back to the tool", other[0].equals("302") && other[2].equals(story + view), other[0] + " " + other[2]);
        String[] draft = ask(r, "POST", "/api/stories/example-story/drafts", "{\"by\":\"Tester\"}");
        String id = draft[1].replaceAll("(?s).*\"id\": ?\"([^\"]+)\".*", "$1"), at = "/api/stories/example-story/drafts/" + id;
        String[] put = ask(r, "PUT", at + "/chapters/m1", "{\"title\":\"Renamed alone\"}");
        String[] undo = ask(r, "POST", at + "/undo", "{}"), redo = ask(r, "POST", at + "/redo", "{}"), save = ask(r, "POST", at + "/save", "{\"by\":\"Tester\"}");
        c.check(name + ": Undo works", put[0].equals("200") && undo[0].equals("200") && undo[1].contains("\"unsaved\": 0") && redo[0].equals("200"), put[1] + undo[1]);
        c.check(name + ": Save works", save[0].equals("200") && save[1].contains("\"ok\": true"), save[1]);
        String saved = everything(data.resolve("example-story"));
        c.check(name + ": the story is written in its own user-data/, in the same format as Scriptorium's", saved.contains("Renamed alone") && Files.exists(data.resolve("example-story/data.json"))
                && Files.readString(data.resolve("example-story/data.json")).matches("(?s).*\"version\": ?4.*") && Files.isDirectory(data.resolve(".settings")), saved.length());
    }

    private static String everything(Path dir) throws IOException {
        StringBuilder all = new StringBuilder();
        for (Path f : AppFolder.files(dir)) if (f.toString().endsWith(".json")) all.append(Files.readString(f));
        return all.toString();
    }

    private static void copyRunnable(Path from, Path to) throws IOException {
        Files.createDirectories(to.getParent());
        Files.copy(from, to);
        if (from.toFile().canExecute() && !to.toFile().setExecutable(true)) throw new IOException("could not make " + to + " runnable");
    }

    private static int freePort() throws IOException {
        try (java.net.ServerSocket s = new java.net.ServerSocket(0)) {
            return s.getLocalPort();
        }
    }

    private static String run(ProcessBuilder b, Map<String, String> env) throws Exception {
        b.environment().putAll(env);
        b.environment().remove("SCRIPTORIUM_ADDONS");
        b.environment().remove("SCRIPTORIUM_TOOL");
        Process p = b.redirectErrorStream(true).start();
        String said = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
        return said + "exit " + p.waitFor();
    }

    /** Starts a script and waits for the link it prints. */
    private static Running start(ProcessBuilder b, Map<String, String> env) throws IOException {
        b.environment().putAll(env);
        b.environment().remove("SCRIPTORIUM_ADDONS");
        if (!env.containsKey("SCRIPTORIUM_DATA_DIR")) b.environment().remove("SCRIPTORIUM_DATA_DIR");
        b.environment().remove("SCRIPTORIUM_TOOL");
        Process p = b.redirectErrorStream(true).start();
        BufferedReader out = new BufferedReader(new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8));
        StringBuilder said = new StringBuilder();
        String line;
        while ((line = out.readLine()) != null) {
            said.append(line).append('\n');
            Matcher m = LINK.matcher(line);
            if (m.find()) {
                Thread drain = new Thread(() -> {
                    try {
                        while (out.readLine() != null) { /* the rest goes to the log */ }
                    } catch (IOException e) { /* it stopped */ }
                });
                drain.setDaemon(true);
                drain.start();
                return new Running(p, Integer.parseInt(m.group(1)), m.group(2), said);
            }
        }
        return new Running(p, 0, "", said);
    }

    private static void stop(Running r) {
        r.process().descendants().forEach(ProcessHandle::destroy);
        r.process().destroy();
        try {
            r.process().onExit().get(20, TimeUnit.SECONDS);
            for (ProcessHandle h : r.process().descendants().toList()) h.onExit().get(20, TimeUnit.SECONDS);
        } catch (Exception e) {
            r.process().destroyForcibly();
        }
    }

    /** {status, body, where it goes on} as the browser that opened the link; "gone" when nothing answers. */
    private static String[] ask(Running r, String method, String path, String body) throws InterruptedException {
        try {
            HttpRequest.Builder q = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + r.port() + path)).timeout(java.time.Duration.ofSeconds(30))
                    .header("Cookie", "tl" + r.port() + "=" + r.token()).header("X-TL", "1")
                    .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
            HttpResponse<String> a = HttpClient.newHttpClient().send(q.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            return new String[] {String.valueOf(a.statusCode()), a.body(), a.headers().firstValue("Location").orElse("")};
        } catch (IOException e) {
            return new String[] {"gone", String.valueOf(e), ""};
        }
    }
}
