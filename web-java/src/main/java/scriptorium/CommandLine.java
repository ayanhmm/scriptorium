package scriptorium;

import scriptorium.store.dao.app.ExportDao;
import scriptorium.web.Routes;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** --list and --viewable: what Scriptorium does without a server. */
final class CommandLine {
    private CommandLine() {}

    /** Answers the exit code. */
    static int run(Routes.Parts app, boolean list, String viewable, String only) throws IOException {
        List<Map<String, Object>> stories = app.stories().list();
        if (only != null) {
            if (!app.stories().isStory(only)) {
                System.out.println("No such story: " + only + " (see --list).");
                return 2;
            }
            stories = stories.stream().filter(m -> only.equals(m.get("folder"))).toList();
        }
        if (list) {
            for (Map<String, Object> m : stories) System.out.println(m.get("folder") + "\t" + m.get("title"));
            return 0;
        }
        if (stories.isEmpty()) {
            System.out.println("There are no stories yet.");
            return 1;
        }
        ExportDao export = new ExportDao(viewable);
        for (Map<String, Object> m : stories) {
            String folder = (String) m.get("folder");
            Path story = app.stories().path(folder);
            Object data = Long.valueOf(4).equals(app.storyFiles().layoutOf(story)) ? app.storyFiles().piecesForPage(story, false) : app.storyFiles().readWhole(story);   // (a read-only copy can't read anything later: it gets everything)
            System.out.println("Wrote " + export.write(folder + "-viewable.html", app.pages().storyWith(data, null)));
        }
        return 0;
    }
}
