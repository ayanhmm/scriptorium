package testsupport;

import scriptorium.util.Json;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** What the server checks share (server_kit.py and testkit.py, in Java): the app's own files, how a server is started and stopped, the test maps. */
public final class Kit {
    private Kit() {}

    public static final Path HOME = AppFolder.HOME;
    public static final boolean ON_WINDOWS = System.getProperty("os.name", "").toLowerCase(java.util.Locale.ROOT).startsWith("windows");
    /** The java of this run, and the classes the runner built (the same the servers run). */
    public static final String JAVA = Path.of(System.getProperty("java.home"), "bin", ON_WINDOWS ? "java.exe" : "java").toString();
    public static final String CLASSES = System.getProperty("scriptorium.classes", HOME.resolve("build/classes").toString());
    public static final String TMP_PREFIX = "scriptorium-java-test-";
    /** While the test maps are traced (ServerTests --trace): where the servers a group starts write their class-load log. */
    public static volatile String classLog = System.getenv("SCRIPTORIUM_CLASS_LOG");

    /**
     * Starts run.sh (run.bat on Windows) with these arguments and variables (SCRIPTORIUM_CLASSES set to the build, the class
     * log added while traced), output and errors together. It is stopped when its group ends.
     */
    public static Process app(List<String> args, Map<String, String> env, Path dir) throws java.io.IOException {
        List<String> cmd = new ArrayList<>(starter());
        cmd.addAll(args);
        ProcessBuilder b = new ProcessBuilder(cmd).redirectErrorStream(true);
        if (dir != null) b.directory(dir.toFile());
        b.environment().put("SCRIPTORIUM_CLASSES", CLASSES);
        b.environment().putAll(env);
        traced(b.environment());
        return Sweep.keep(b.start());
    }

    /** What a program printed (output and errors) when it ended, with its exit code; it is stopped after timeout seconds. */
    public record Ran(int code, String out) {}

    public static Ran ran(Process p, double timeout) throws java.io.IOException {
        byte[][] got = new byte[1][];
        Thread reader = new Thread(() -> {
            try {
                got[0] = p.getInputStream().readAllBytes();
            } catch (java.io.IOException e) {
                got[0] = new byte[0];
            }
        });
        reader.start();
        try {
            if (!p.waitFor((long) (timeout * 1000), TimeUnit.MILLISECONDS)) end(p);
            reader.join(5000);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        return new Ran(p.isAlive() ? -1 : p.exitValue(), got[0] == null ? "" : new String(got[0], StandardCharsets.UTF_8));
    }

    /** Runs a command to its end (output and errors together). */
    public static Ran run(List<String> cmd, Map<String, String> env, Path dir, double timeout) throws java.io.IOException {
        ProcessBuilder b = new ProcessBuilder(cmd).redirectErrorStream(true);
        if (dir != null) b.directory(dir.toFile());
        b.environment().putAll(env);
        return ran(Sweep.keep(b.start()), timeout);
    }

    /** Adds the class-load log to the variables of a program that starts the app (run.sh / run.bat), while one is traced. */
    public static Map<String, String> traced(Map<String, String> env) {
        if (classLog != null && !classLog.isEmpty()) env.put("SCRIPTORIUM_CLASS_LOG", classLog);
        return env;
    }

    /** The command that builds and starts the app here. */
    public static List<String> starter() {
        return ON_WINDOWS ? List.of("cmd", "/c", HOME.resolve("run.bat").toString()) : List.of(HOME.resolve("run.sh").toString());
    }

    /** Stops a program a check started, and its children (run.bat starts Java as a program of its own); waits until it has ended. */
    public static void end(Process p) {
        if (p == null || !p.isAlive()) return;
        p.descendants().forEach(ProcessHandle::destroy);
        p.destroy();
        try {
            if (!p.waitFor(5, TimeUnit.SECONDS)) {
                p.descendants().forEach(ProcessHandle::destroyForcibly);
                p.destroyForcibly().waitFor(5, TimeUnit.SECONDS);
            }
            p.onExit().get(5, TimeUnit.SECONDS);
        } catch (Exception gone) {
            // (it has ended, or can't be waited for any longer)
        }
    }

    /** Did a deleted story reach the Trash? On Windows it is in the real Recycle Bin, under a name of Windows' own. */
    public static boolean inTrash(Path home, String folder) { return ON_WINDOWS || Files.isRegularFile(home.resolve(".Trash").resolve(folder).resolve("data.json")); }

    /** Where p is inside folder, with / on every computer. */
    public static String inside(Path p, Path folder) { return AppFolder.inside(folder, p); }

    /** The map's entry for this file: its own, else the longest folder entry ("dir/") it is in; null when the map doesn't know it. */
    public static List<Object> mapEntry(String path, Map<String, Object> files) {
        if (files.containsKey(path)) return Json.listOrEmpty(files.get(path));
        String best = null;
        for (String k : files.keySet()) if (k.endsWith("/") && path.startsWith(k) && (best == null || k.length() > best.length())) best = k;
        return best == null ? null : Json.listOrEmpty(files.get(best));
    }

    public static String read(Path p) throws IOException { return Files.readString(p, StandardCharsets.UTF_8); }

    public static String read(String rel) throws IOException { return read(HOME.resolve(rel)); }

    /** The page's whole stylesheet: its parts in static/page/css/ (never none of them). */
    public static String pageCss() throws IOException {
        StringBuilder b = new StringBuilder();
        List<Path> parts = new ArrayList<>();
        for (Path f : AppFolder.files(HOME.resolve("static/page/css"))) if (f.getParent().equals(HOME.resolve("static/page/css")) && f.toString().endsWith(".css")) parts.add(f);
        if (parts.isEmpty()) throw new IOException("no stylesheet parts");
        for (Path f : parts) b.append(read(f));
        return b.toString();
    }

    /** All the server's Java, every package (never none of it). */
    public static String javaSources() throws IOException {
        StringBuilder b = new StringBuilder();
        for (Path f : AppFolder.files(HOME.resolve("src/main/java"))) if (f.toString().endsWith(".java")) b.append(read(f));
        if (b.isEmpty()) throw new IOException("no Java sources");
        return b.toString();
    }

    /** The ignore rules, one per line (the checks read them; they never run git). */
    public static List<String> ignoreRules() throws IOException {
        List<String> out = new ArrayList<>();
        for (String l : read(".gitignore").split("\n", -1)) if (!l.strip().isEmpty() && !l.startsWith("#")) out.add(l.strip());
        return out;
    }

    private static final Pattern LIB = Pattern.compile("window.__LIB=(.*?);window.__TL_SERVER", Pattern.DOTALL);

    /** What the stories screen lists (window.__LIB), or an empty map. */
    public static Map<String, Object> storiesListed(TestServer s) throws IOException {
        Answer a = s.get("/");
        return a.status() == 200 ? storiesListedFrom(a.text()) : new java.util.LinkedHashMap<>();
    }

    /** The stories a stories screen's page lists (window.__LIB), from its text. */
    public static Map<String, Object> storiesListedFrom(String page) {
        Matcher m = LIB.matcher(page);
        Map<String, Object> o = m.find() ? Json.object(m.group(1)) : null;
        return o == null ? new java.util.LinkedHashMap<>() : o;
    }

    /** The files whose changes the checks cover (not built output, user data or media), relative to the Scriptorium folder. */
    public static List<String> sourceFiles() throws IOException {
        List<String> out = new ArrayList<>();
        for (String top : List.of("src", "static", "user-additional-features")) {
            for (Path f : AppFolder.files(HOME.resolve(top))) {
                String rel = AppFolder.inside(HOME, f);
                boolean skip = false;
                for (String part : rel.split("/")) if (List.of("__pycache__", "user-data", "img", "video", "icons").contains(part)) skip = true;
                String n = f.getFileName().toString();
                if (skip || n.startsWith(".") || n.endsWith(".pyc") || n.endsWith(".png") || n.endsWith(".webp") || n.endsWith(".mp4") || n.endsWith(".jpg")) continue;
                out.add(rel);
            }
        }
        out.addAll(List.of("run.sh", "run.bat", "start.bat"));
        out.sort(null);
        return out;
    }

    /** {file: its SHA-256} of every source file. */
    public static Map<String, Object> fingerprints() throws IOException {
        Map<String, Object> out = new TreeMap<>();
        for (String f : sourceFiles()) {
            Path p = HOME.resolve(f);
            if (Files.isRegularFile(p)) out.put(f, sha256(Files.readAllBytes(p)));
        }
        return out;
    }

    public static String sha256(byte[] b) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(b));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** A JSON file, or otherwise when it is missing or not JSON. */
    public static Object load(Path p, Object otherwise) {
        try {
            return Json.parse(Files.readString(p, StandardCharsets.UTF_8));
        } catch (IOException | Json.Bad | RuntimeException e) {
            return otherwise;
        }
    }

    /** Waits up to seconds for a condition (checked every 50 ms). */
    public static boolean until(double seconds, java.util.function.BooleanSupplier ok) {
        long end = System.nanoTime() + (long) (seconds * 1e9);
        while (System.nanoTime() < end) {
            try {
                if (ok.getAsBoolean()) return true;
                Thread.sleep(50);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return ok.getAsBoolean();
    }

    public static void sleep(double seconds) {
        try {
            Thread.sleep((long) (seconds * 1000));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
