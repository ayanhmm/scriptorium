package scriptorium.link;

import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.TestServer;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.FileSystems;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout4;

/** Test group: link. The link is the same at every start; Make a new link changes it, for every browser but the one that asked. */
public final class SecretLinkTest {
    private SecretLinkTest() {}

    private static final Map<String, String> PAGE = Map.of("X-TL", "1");

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch(), file = lib.resolve(".settings").resolve("secret-link.json");
        boolean posix = FileSystems.getDefault().supportedFileAttributeViews().contains("posix");
        writeLayout4(lib.resolve("tale"), story());
        TestServer s = TestServer.start(lib);
        try {
            String first = s.token;
            c.check("the secret is long and random", first.matches("[A-Za-z0-9_-]{32}"));
            c.check("it is kept in the stories folder's .settings/", Files.readString(file).contains(first));
            if (posix) c.check("only this computer's user can read it", PosixFilePermissions.toString(Files.getPosixFilePermissions(file)).equals("rw-------"));
            s = s.restart();
            c.check("the next start has the same link, so an open page and a bookmark go on", s.token.equals(first) && s.get("/api/stories").status() == 200);

            c.check("a new link is not made without the secret", s.postNoCookie("/api/link/new", "{}").status() == 403);
            c.check("nor without the page's header (another website's form)", s.req("POST", "/api/link/new", "{}", Map.of("X-TL", ""), true, null).status() == 403);
            c.check("nor by opening an address", s.get("/api/link/new").status() == 404 && Files.readString(file).contains(first));

            Answer made = s.req("POST", "/api/link/new", "{}", PAGE);
            String cookie = String.valueOf(made.header("set-cookie")), next = cookie.replaceAll("^tl\\d+=([\\w-]+);.*$", "$1");
            c.check("Make a new link gives the browser that asked the new secret, out of the page's reach", made.status() == 200 && next.matches("[A-Za-z0-9_-]{32}") && !next.equals(first) && cookie.contains("HttpOnly") && cookie.contains("SameSite=Strict"));
            c.check("the answer itself does not tell it", !made.text().contains(next));
            c.check("the old secret stops working at once", s.get("/api/stories").status() == 401 && s.post("/api/stories", "{}").status() == 403);
            c.check("and so does the old link", s.getNoCookie("/?t=" + first).status() == 401);
            for (int i = 0; i < 50 && !s.printed().contains(next); i++) Thread.sleep(20);
            c.check("the new link is printed in the start window", s.printed().contains(":" + s.port + "/?t=" + next));
            s.token = next;
            c.check("the new one works", s.get("/api/stories").status() == 200);
            Answer b = s.post("/api/backup/make", "{\"oldVersions\": true, \"settings\": true}");
            c.check("a backup with the settings has no secret in it", b.status() == 200 && !zipHas(s.get("/api/backup/file?name=" + b.obj().get("name")).body(), next, "secret-link"));
            c.check("nor has the log", !logs(lib).contains(next) && !logs(lib).contains(first));
            s = s.restart();
            c.check("the new link is the one kept", s.token.equals(next));

            s.close();
            Files.writeString(file, "{\"secret\": \"short\"}");
            s = TestServer.start(lib);
            c.check("a secret that was not made here is not used", s.token.matches("[A-Za-z0-9_-]{32}"));
            if (posix) {
                String seen = s.token;
                s.close();
                Files.setPosixFilePermissions(file, PosixFilePermissions.fromString("rw-r--r--"));
                s = TestServer.start(lib);
                c.check("a secret others could have read is replaced", !s.token.equals(seen) && PosixFilePermissions.toString(Files.getPosixFilePermissions(file)).equals("rw-------"));
            }
        } finally {
            s.stop();
            AppFolder.delete(lib);
        }
    }

    private static boolean zipHas(byte[] zip, String... words) throws IOException {
        try (InputStream in = new java.io.ByteArrayInputStream(zip); ZipInputStream z = new ZipInputStream(in)) {
            int n = 0;
            for (ZipEntry e; (e = z.getNextEntry()) != null; n++) {
                String all = e.getName() + new String(z.readAllBytes(), StandardCharsets.UTF_8);
                for (String w : words) if (all.contains(w)) return true;
            }
            if (n == 0) throw new IOException("the backup is empty");
            return false;
        }
    }

    private static String logs(Path lib) throws IOException {
        StringBuilder b = new StringBuilder();
        try (Stream<Path> l = Files.list(lib.resolve(".settings").resolve("logs"))) {
            for (Path p : l.toList()) b.append(Files.readString(p));
        }
        return b.toString();
    }
}
