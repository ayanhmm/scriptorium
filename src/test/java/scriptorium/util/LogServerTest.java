package scriptorium.util;

import testsupport.Answer;
import testsupport.AppFolder;
import testsupport.Checks;
import testsupport.Kit;
import testsupport.Py;
import testsupport.PyJson;
import testsupport.TestServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import static testsupport.StoryFixtures.story;
import static testsupport.StoryFixtures.writeLayout4;

/**
 * Test group: log_server (the server checks' "log"; the Java unit group log is LogTest). The running server keeps a log in the
 * stories folder's .settings/logs/ (util/Log). It never holds the secret link, a story's text or a request's body; an unexpected
 * error is written with its stack trace, the method and the path without its query; the log folder is never listed as a story;
 * and a log that can't be written never stops the app.
 */
public final class LogServerTest {
    private LogServerTest() {}

    /** Every log file of the stories folder, in order, as one text. */
    private static String logText(Path lib) {
        StringBuilder b = new StringBuilder();
        try {
            for (Path f : AppFolder.files(lib.resolve(".settings").resolve("logs"))) {
                String n = f.getFileName().toString();
                if (f.getParent().equals(lib.resolve(".settings").resolve("logs")) && n.startsWith("scriptorium.") && n.endsWith(".log")) b.append(new String(Files.readAllBytes(f), StandardCharsets.UTF_8));
            }
        } catch (IOException gone) {
            // (a file that went while it was read)
        }
        return b.toString();
    }

    private static int count(String text, String what) {
        int n = 0;
        for (int at = text.indexOf(what); at >= 0; at = text.indexOf(what, at + what.length())) n++;
        return n;
    }

    public static void run(Checks c) throws Exception {
        Path lib = AppFolder.scratch();
        Path blocked = AppFolder.scratch();
        try {
            running(c, lib);
            writeLayout4(blocked.resolve("tale"), story());
            Files.createDirectories(blocked.resolve(".settings"));
            Files.writeString(blocked.resolve(".settings").resolve("logs"), "a file where the log folder should be");
            boolean ok;
            try (TestServer s2 = TestServer.start(blocked)) {
                ok = s2.get("/").status() == 200;
            } catch (IOException notStarted) {
                ok = false;
            }
            c.check("a log that can't be written never stops the app", ok);
        } finally {
            AppFolder.delete(lib);
            AppFolder.delete(blocked);
        }
    }

    private static void running(Checks c, Path lib) throws Exception {
        writeLayout4(lib.resolve("tale"), story("A Secret Title Nobody Logs"));
        try (TestServer s = TestServer.start(lib, Map.of("SCRIPTORIUM_CHECKS", "1"))) {
            c.check("the terminal still shows the link first, as before", s.link.startsWith("Scriptorium is running in your browser: http://") && s.lines.stream().noneMatch(l -> l.contains("started on port")), s.lines);
            Answer home = s.get("/");
            String listed = s.get("/api/stories").text();
            c.check("the log folder is never listed as a story", home.status() == 200 && home.text().contains("A Secret Title Nobody Logs") && !listed.contains(".settings") && !listed.contains("logs"), listed);
            s.post("/api/stories/tale/save", Py.map("files", Py.map("bodies/char--Mira.json", PyJson.dumps(Py.map("key", "char:Mira", "text", Py.map("premise", "WORDS OF THE STORY"))))));
            Answer fail = s.req("POST", "/api/test/fail?t=" + s.token + "&q=QUERYPART", Py.map("note", "A REQUEST BODY"));
            Kit.until(0.3, () -> logText(lib).contains("\tat "));   // (the error's lines are written: at most as long as the Python waited)
            String text = logText(lib);
            c.check("an unexpected error is answered with 500 and a plain message", fail.status() == 500 && fail.text().contains("Something went wrong"), fail.status() + " " + fail.text());
            c.check("the log is written in .settings/logs/ of the stories folder", Files.isRegularFile(lib.resolve(".settings").resolve("logs").resolve("scriptorium.0.log")) && text.contains("started on port"), text);
            c.check("an unexpected error is logged with its stack trace, the method and the path", text.contains("ERROR Unexpected error answering POST /api/test/fail") && text.contains("IllegalStateException") && text.contains("\tat "), text);
            c.check("the log never holds the secret, a query, a request body or a story's words", !text.contains(s.token) && !text.contains("QUERYPART") && !text.contains("A REQUEST BODY") && !text.contains("WORDS OF THE STORY") && !text.contains("A Secret Title Nobody Logs"), text);
            for (int i = 0; i < 8; i++) {   // a page that is closed before its answer arrives
                try (Socket k = new Socket("127.0.0.1", s.port)) {
                    k.setSoLinger(true, 0);
                    OutputStream out = k.getOutputStream();
                    out.write(("GET /story/tale/chart HTTP/1.1\r\nHost: 127.0.0.1:" + s.port + "\r\nCookie: tl" + s.port + "=" + s.token + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
                    out.flush();
                }
            }
            Kit.sleep(0.8);
            String after = logText(lib);
            c.check("a page closed before its answer arrives is not logged as an error", count(after, "Unexpected error") == 1 && s.get("/").status() == 200, after);
        }
    }
}
