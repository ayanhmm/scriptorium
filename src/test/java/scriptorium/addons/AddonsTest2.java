package scriptorium.addons;

import testsupport.Answer;
import testsupport.Checks;
import testsupport.Py;
import testsupport.TestServer;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import static scriptorium.addons.AddonsTest.PNG;

/** Test group: addons, its second half: without the add-ons folder named, and with the app's own add-ons. */
final class AddonsTest2 {
    private AddonsTest2() {}

    private static Object error(Answer a) { return a.obj().get("error"); }

    /** A server whose add-ons folder is empty. */
    static void without(Checks c, TestServer s, Path lib) throws IOException {
        String page = s.get("/story/tale/chart").text();
        c.check("without it, its places are empty and the page knows it is missing", page.contains("var ADDONS = {};") && !page.contains("__testAddon") && !page.contains("<!--#addon"));
        c.check("without the AI agents add-on, the suggestion requests are not answered", "Unknown request.".equals(error(s.post("/api/stories/tale/addons/suggestions", Map.of()))));
        c.check("without it, its address and its requests are not answered", s.get("/addons/test/ping").status() == 404 && "Unknown request.".equals(error(s.post("/api/stories/tale/addons/testEcho", Map.of()))));
        c.check("a missing add-on's place says to contact the app administrator", page.contains("cannot connect. Contact the app administrator to get it.") && page.contains("function needAddon(id)"));
        AddonsTest.picture(lib);
        c.check("without the pictures add-on the server neither takes nor sends pictures (they stay in the story's images/ folder)", s.post("/api/image/tale", Py.map("ext", "png", "data", PNG)).status() == 404 && s.get("/img/tale/img-1.png").status() == 404 && Files.exists(lib.resolve("tale").resolve("images").resolve("img-1.png")));
    }

    /** A server with the app's own add-ons (none named). */
    static void ownAddons(Checks c, TestServer s) throws IOException {
        StringBuilder all = new StringBuilder();
        for (String v : new String[] {"chart", "scenes", "connections", "writing"}) all.append(s.get("/story/tale/" + v).text());   // (each page has its own view's part)
        String real = all.toString();
        c.check("the app's own add-ons folder is used when no other is named", real.contains("var ADDONS = ") && !real.contains("__testAddon"));
        c.check("the scene board add-on (user-additional-features/scene-board/) is installed and in the page, its styles too", real.contains("\"scene-board\": true") && real.contains("function buildBoard(") && real.contains(".bcard {"));
        c.check("the connections page add-on (user-additional-features/connections/) is installed and in the page, its styles too", real.contains("\"connections\": true") && real.contains("function buildRel(") && real.contains(".rnode {"));
        c.check("the writing desk add-on (user-additional-features/writing-desk/) is installed and in the page, its styles too", real.contains("\"writing-desk\": true") && real.contains("function enterWriting(") && real.contains("body.writing #writeBar {"));
        Answer a2 = s.post("/api/image/tale", Py.map("ext", "png", "data", PNG));
        Object name = a2.obj().getOrDefault("name", "");
        c.check("the pictures add-on (user-additional-features/pictures/) is installed, in the page, and its server part takes and sends pictures", real.contains("\"pictures\": true") && real.contains("function bodyImages(") && a2.status() == 200 && s.get("/img/tale/" + name).status() == 200, a2.status() + " " + a2.text());
        c.check("the timeline chart add-on (user-additional-features/timeline-chart/) is installed and in the page, its styles too", real.contains("\"timeline-chart\": true") && real.contains("function renderChart(") && real.contains(".arcspan {"));
        c.check("the storylines add-on (user-additional-features/storylines/) is installed and in the page", real.contains("\"storylines\": true") && real.contains("function openPlotPicker(") && real.contains("function fillPlotlines("));
    }
}
