package testsupport;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Stream;

/** Where the app under test is (the Scriptorium folder), and scratch folders the checks make and take away. */
public final class AppFolder {
    private AppFolder() {}

    public static final Path HOME = Path.of(System.getProperty("scriptorium.home", ".")).toAbsolutePath().normalize();

    /** Every file under a folder, in a set order; none when the folder isn't there. */
    public static List<Path> files(Path dir) throws IOException {
        if (!Files.isDirectory(dir)) return List.of();
        try (Stream<Path> s = Files.walk(dir)) {
            return s.filter(Files::isRegularFile).sorted().toList();
        }
    }

    /** Where p is inside folder, with / on every computer. */
    public static String inside(Path folder, Path p) { return folder.relativize(p).toString().replace('\\', '/'); }

    public static Path scratch() throws IOException { return Files.createTempDirectory("scriptorium-java-test-"); }

    public static void copy(Path from, Path to) throws IOException {
        for (Path f : files(from)) {
            Path dest = to.resolve(from.relativize(f).toString());
            Files.createDirectories(dest.getParent());
            Files.copy(f, dest);
        }
    }

    public static void delete(Path dir) throws IOException {
        if (!Files.exists(dir)) return;
        try (Stream<Path> s = Files.walk(dir)) {
            for (Path p : s.sorted(Comparator.reverseOrder()).toList()) deleteOne(p);
        }
    }

    /** On Windows a file just used (by a program that is still closing, or the virus scanner) can't be deleted for a moment: tried again for up to 5 seconds. */
    private static void deleteOne(Path p) throws IOException {
        for (int i = 0; ; i++) {
            try {
                Files.deleteIfExists(p);
                return;
            } catch (IOException e) {
                if (i == 50) throw e;
                try {
                    Thread.sleep(100);
                } catch (InterruptedException stop) {
                    Thread.currentThread().interrupt();
                    throw e;
                }
            }
        }
    }
}
