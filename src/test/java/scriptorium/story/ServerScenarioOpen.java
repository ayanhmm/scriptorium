package scriptorium.story;

import testsupport.Answer;
import testsupport.Checks;
import testsupport.PyJson;
import testsupport.StoryFixtures;

import java.io.IOException;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;
import java.util.regex.Pattern;

import static scriptorium.story.ServerScenario.exists;
import static scriptorium.story.ServerScenario.load;
import static scriptorium.story.ServerScenario.num;
import static scriptorium.story.ServerScenario.TL;
import static testsupport.Py.truthy;
import static testsupport.StoryFixtures.with;

/** Part of group "server": the link and its secret, the host names, the stories screen and its cards, the editor page, and who may save. */
final class ServerScenarioOpen {
    private static final Pattern COUNTS = Pattern.compile("\"(characters|scenes|words)\":\\s*\\d");

    private ServerScenarioOpen() {}

    static void run(Checks c, ServerScenario x) throws IOException {
        int port = x.port;
        String token = x.token;
        c.check("it started and printed a link with a secret", truthy(token));
        c.check("the link it prints is http://scriptorium.localhost:<port>/ (any .localhost name is this computer)", x.line.strip().endsWith("http://scriptorium.localhost:" + port + "/?t=" + token));
        c.check("it answers at scriptorium.localhost (and still at 127.0.0.1 and localhost), and refuses any other name", x.getHost("/", "scriptorium.localhost:" + port).status() == 200 && x.getHost("/", "localhost:" + port).status() == 200 && x.get("/").status() == 200 && List.of(400, 403, 421).contains(x.getHost("/", "evil.example:" + port).status()));
        c.check("no secret, no access", x.getNoCookie("/").status() == 401);
        Answer a = x.getNoCookie("/?t=" + token);
        c.check("the link sets a cookie and goes to the stories", a.status() == 303 && a.header("Set-Cookie").contains("tl" + port + "=") && a.header("Set-Cookie").contains("HttpOnly"));
        c.check("#16 (2026-12-09) the secret's cookie is named after this server's port, so another server's cookie on scriptorium.localhost does not replace it", x.req("GET", "/", null, Map.of("Cookie", "tl" + (port + 1) + "=someone-elses; tl" + port + "=" + token), false, null).status() == 200 && x.req("GET", "/", null, Map.of("Cookie", "tl=" + token), false, null).status() == 401);
        a = x.get("/");
        c.check("the stories screen lists the story", a.status() == 200 && a.text().contains("The Salt Road") && a.text().contains("__LIB"));

        // the stories screen's cards
        Map<String, Object> card = exists(x.cardp) ? load(x.cardp) : new LinkedHashMap<>();
        c.check("listing writes a small card.json: version, folder, title, number of chapters, when last saved, and nothing else", new ArrayList<>(new TreeSet<>(card.keySet())).equals(List.of("chapters", "folder", "saved", "title", "v")) && card.get("saved") instanceof Long && num(card.get("v"), 1) && "the-salt-road".equals(card.get("folder")) && "The Salt Road".equals(card.get("title")) && num(card.get("chapters"), 8), card);
        x.putCard(with(card, "title", "From the card"));
        c.check("the card is trusted: the stories screen does not open the story to draw its card", x.get("/").text().contains("From the card"));
        x.putCard(with(with(card, "folder", "another-story"), "title", "A copied card"));
        String body = x.get("/").text();
        c.check("a card that names another folder (a story copied by hand) is ignored and made again", !body.contains("A copied card") && body.contains("The Salt Road") && "the-salt-road".equals(load(x.cardp).get("folder")));
        x.putCard("not json {");
        c.check("a damaged card is treated as missing and made again", x.get("/").text().contains("The Salt Road") && num(load(x.cardp).get("v"), 1));
        Files.delete(x.cardp);
        c.check("a missing card is made again", x.get("/").text().contains("The Salt Road") && exists(x.cardp));
        String first = x.get("/").text(), second = x.get("/").text();
        int lib = first.indexOf("__LIB");
        String listed = second.substring(second.lastIndexOf("window.__LIB") < 0 ? 0 : second.lastIndexOf("window.__LIB") + "window.__LIB".length());
        if (listed.contains("</script>")) listed = listed.substring(0, listed.indexOf("</script>"));
        c.check("the page's story list carries no counts of characters, scenes or words", !(lib < 0 ? first : first.substring(0, lib)).contains("\"characters\"") && !COUNTS.matcher(listed).find());
        c.check("another host name is refused", x.getHost("/", "evil.example").status() == 403);

        // the editor page, and the icon
        a = x.get("/story/the-salt-road/chart");
        String page = a.text();
        c.check("a story opens in the editor page, with no stamp in its settings", a.status() == 200 && page.contains("Silver compass") && page.contains("var SERVER = {") && !page.contains("\"stamp\""));
        Answer f = x.getNoCookie("/favicon.png");
        byte[] png = f.body();
        c.check("the browser tab gets the app icon (served without the secret: it is only a picture)", f.status() == 200 && png.length >= 4 && (png[0] & 0xff) == 0x89 && png[1] == 'P' && png[2] == 'N' && png[3] == 'G' && f.headers().toString().contains("image/png"));
        c.check("the stories screen and the editor page both point to the icon", x.get("/").text().contains("href=\"/favicon.png\"") && page.contains("href=\"/favicon.png\""));
        c.check("a story that does not exist is a 404", x.get("/story/nope").status() == 404 && x.get("/story/..%2F..%2Fetc").status() == 404);

        // who may save
        x.d = StoryFixtures.story("Edited In The Browser");
        String text = PyJson.dumps(x.d);
        c.check("saving needs the page's own header", x.postSave("the-salt-road", text, Map.of(), true).status() == 403);
        c.check("saving needs the cookie", x.postSave("the-salt-road", text, TL, false).status() == 403);
    }
}
