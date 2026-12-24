import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.stream.Stream;
import javax.tools.JavaCompiler;
import javax.tools.ToolProvider;

/**
 * Builds Scriptorium when its Java sources changed: what run.sh does on a Mac, for run.bat on Windows.
 * Run straight from its source, from the app's folder: java src/main/windows/AppBuilder.java
 * It works on any computer, so the checks try it on a Mac too. Keep it in step with run.sh.
 */
final class AppBuilder {
    private AppBuilder() {}

    private static final PrintStream OUT = new PrintStream(System.out, true, StandardCharsets.UTF_8);
    private static final JavaCompiler JAVAC = ToolProvider.getSystemJavaCompiler();

    public static void main(String[] args) throws Exception {
        Path classes = Path.of(setting("SCRIPTORIUM_CLASSES", "build/classes")).toAbsolutePath(), addOns = Path.of(setting("SCRIPTORIUM_ADDONS", "user-additional-features"));
        List<Path> app = java(Path.of("src/main/java")), withJava = addOns(addOns);
        List<Path> all = new ArrayList<>(app);
        for (Path a : withJava) all.addAll(java(a.resolve("server")));
        String state = state(all);
        Path built = classes.resolve(".sources");
        if (Files.isRegularFile(built) && Files.readString(built).equals(state)) return;
        OUT.println("Building Scriptorium…");
        if (JAVAC == null) fail("This Java can't build: install a JDK (21 or newer), not only a JRE.");
        long mine = ProcessHandle.current().pid();
        Path made = classes.resolveSibling(classes.getFileName() + ".new-" + mine), old = classes.resolveSibling(classes.getFileName() + ".old-" + mine);
        try {
            Files.createDirectories(made);
            if (!compile(app, made, System.err)) System.exit(1);
            for (Path a : withJava) addOn(a, made);
            Files.writeString(made.resolve(".sources"), state);
            if (Files.isDirectory(classes)) move(classes, old);   // swapped in: a server already running from the old folder never finds it half made
            move(made, classes);
        } finally {
            remove(made);
            remove(old);
        }
    }

    /** An add-on that doesn't build is left out (the app says so when it starts), never the whole build. */
    private static void addOn(Path a, Path made) throws IOException {
        java.io.ByteArrayOutputStream said = new java.io.ByteArrayOutputStream();
        if (compile(java(a.resolve("server")), made, said)) return;
        OUT.println("add-on " + a.getFileName() + ": its Java did not build, so it is left out:");
        said.toString(StandardCharsets.UTF_8).lines().limit(5).forEach(l -> OUT.println("    " + l));
    }

    private static boolean compile(List<Path> sources, Path made, java.io.OutputStream errors) {
        if (sources.isEmpty()) return true;
        List<String> how = new ArrayList<>(List.of("--release", "21", "-Xlint:all", "-Werror", "-encoding", "UTF-8", "-cp", made.toString(), "-d", made.toString()));
        for (Path p : sources) how.add(p.toString());
        return JAVAC.run(null, errors, errors, how.toArray(new String[0])) == 0;
    }

    private static String setting(String name, String usual) {
        String v = System.getenv(name);
        return v == null || v.isBlank() ? usual : v;
    }

    /** The add-ons with Java of their own: a folder with addon.json and server/. */
    private static List<Path> addOns(Path dir) throws IOException {
        if (!Files.isDirectory(dir)) return List.of();
        try (Stream<Path> all = Files.list(dir)) {
            return all.filter(d -> Files.isRegularFile(d.resolve("addon.json")) && Files.isDirectory(d.resolve("server"))).sorted().toList();
        }
    }

    private static List<Path> java(Path dir) throws IOException {
        try (Stream<Path> all = Files.walk(dir)) { return all.filter(p -> p.toString().endsWith(".java")).sorted().toList(); }
    }

    /** What is built is known by every source's content, never by its date. */
    private static String state(List<Path> sources) throws IOException, NoSuchAlgorithmException {
        StringBuilder out = new StringBuilder();
        for (Path p : sources) out.append(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(Files.readAllBytes(p)))).append("  ").append(p).append('\n');
        return out.toString();
    }

    /** Windows holds a folder for a moment while something looks into it (a virus scanner likes new files), so this is tried for a while. */
    private static void move(Path from, Path to) throws InterruptedException {
        for (int i = 0; i < 20; i++) {
            try {
                Files.move(from, to);
                return;
            } catch (IOException e) {
                Thread.sleep(150);
            }
        }
        fail("The new build could not be put in place. If Scriptorium is running in another window, close that window first.");
    }

    private static void fail(String why) {
        System.err.println(why);
        System.exit(1);
    }

    private static void remove(Path dir) throws IOException {
        if (!Files.exists(dir)) return;
        try (Stream<Path> all = Files.walk(dir)) {
            for (Path p : all.sorted(Comparator.reverseOrder()).toList()) {
                try {
                    Files.deleteIfExists(p);
                } catch (IOException ignored) {
                    // (held for a moment: it stays in build/, which is only built files)
                }
            }
        }
    }
}
