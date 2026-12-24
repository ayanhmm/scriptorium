package scriptorium.start;

import testsupport.AppFolder;
import testsupport.Checks;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Test group: windows_start. The Windows builder makes what run.sh makes, and the command files are ones Windows can read. */
public final class WindowsStartTest {
    private WindowsStartTest() {}

    private static final Path HOME = AppFolder.HOME;

    public static void run(Checks c) throws Exception {
        Path scratch = AppFolder.scratch();
        try {
            Path mine = scratch.resolve("classes");
            String first = build(HOME, mine), second = build(HOME, mine);
            c.check("the Windows builder makes the same classes as run.sh", classes(mine).equals(classes(Path.of(System.getProperty("scriptorium.classes")))) && !classes(mine).isEmpty(), first);
            c.check("with nothing changed it builds nothing", first.contains("Building") && second.isEmpty(), second);

            Path app = scratch.resolve("an app (it's a copy)"), source = app.resolve("src/main/java/a/A.java"), bad = app.resolve("user-additional-features/bad/server/Bad.java");
            AppFolder.copy(HOME.resolve("src/main/windows"), app.resolve("src/main/windows"));
            write(source, "package a; public class A { }");
            write(bad, "public class Bad { no }");
            write(app.resolve("user-additional-features/bad/addon.json"), "{}");
            Path out = scratch.resolve("small");
            String said = build(app, out);
            c.check("an add-on whose Java does not build is left out and named, the rest is built", said.contains("add-on bad: its Java did not build") && Files.exists(out.resolve("a/A.class")), said);
            write(source, "package a; public class A { class B { } }");
            Files.setLastModifiedTime(source, java.nio.file.attribute.FileTime.fromMillis(0));
            said = build(app, out);
            c.check("a changed source is built again, whatever its date", Files.exists(out.resolve("a/A$B.class")), said);
        } finally {
            AppFolder.delete(scratch);
        }
        for (String f : List.of("run.bat", "start.bat", "src/main/windows/find-java.bat")) {
            String t = Files.readString(HOME.resolve(f));
            c.check(f + " has Windows' own line ends (it finds no label without them)", t.contains("\r\n") && !t.replace("\r\n", "").contains("\n"));
        }
        c.check("git keeps those line ends, and plain ones for everything else", Files.readString(HOME.resolve(".gitattributes")).contains("* text=auto eol=lf\n*.bat text eol=crlf"));
        c.check("run.bat starts the app with run.sh's memory settings", javaOptions("run.sh").equals(javaOptions("run.bat")) && javaOptions("run.bat").size() >= 4, javaOptions("run.bat"));
    }

    private static String build(Path app, Path classes) throws IOException, InterruptedException {
        ProcessBuilder b = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(), "src/main/windows/AppBuilder.java").directory(app.toFile()).redirectErrorStream(true);
        b.environment().put("SCRIPTORIUM_CLASSES", classes.toString());
        b.environment().remove("SCRIPTORIUM_ADDONS");
        Process p = b.start();
        String said = new String(p.getInputStream().readAllBytes(), java.nio.charset.StandardCharsets.UTF_8);
        return p.waitFor() == 0 ? said : "failed: " + said;
    }

    private static List<String> classes(Path dir) throws IOException {
        return AppFolder.files(dir).stream().map(f -> dir.relativize(f).toString()).filter(n -> n.endsWith(".class")).toList();
    }

    private static List<String> javaOptions(String script) throws IOException {
        Matcher m = Pattern.compile("-(Xms\\w+|XX:\\S+|Xss\\w+)|\\b768m\\b").matcher(Files.readString(HOME.resolve(script)));
        return m.results().map(java.util.regex.MatchResult::group).distinct().sorted().toList();
    }

    private static void write(Path f, String text) throws IOException {
        Files.createDirectories(f.getParent());
        Files.writeString(f, text);
    }
}
