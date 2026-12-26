package scriptorium.draft;

import scriptorium.util.Json;
import testsupport.Answer;
import testsupport.Py;
import testsupport.TestServer;

import java.io.IOException;
import java.util.Map;

/** One browser tab's draft. */
final class Tab {
    TestServer s;
    final String at, by;
    final Answer opened;
    String id;

    Tab(TestServer s, String folder) throws IOException { this(s, folder, "Tester"); }

    Tab(TestServer s, String folder, String by) throws IOException {
        this.s = s;
        this.at = "/api/stories/" + folder + "/drafts";
        this.by = by;
        opened = s.post(at, Py.map("by", by));
        id = Json.str(opened.obj().get("id"));
    }

    /** POST …/drafts/<id>/<what> with these fields (name, value, …). */
    Answer act(String what, Object... fields) throws IOException { return s.post(at + "/" + id + "/" + what, Py.map(fields)); }

    /** A change to one thing of the story, as the page's REST calls make it. */
    Answer thing(String method, String path, Object... fields) throws IOException {
        return s.req(method, at + "/" + id + "/" + path, Py.map(fields), Map.of("X-TL", "1"));
    }

    Answer state() throws IOException { return s.get(at + "/" + id); }

    Map<String, Object> save(Object... fields) throws IOException {
        Map<String, Object> m = Py.map("by", by);
        m.putAll(Py.map(fields));
        return s.post(at + "/" + id + "/save", m).obj();
    }
}
