package scriptorium.story.api;

import scriptorium.fields.StoryFields;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** What is in a story, one thing at a time, whichever layout its files are kept in. A thing that isn't there is null. */
public interface StoryReading {
    /** The things a story has a list and descriptions of. The key is what its files call it. */
    enum Kind {
        CHARACTER("char", StoryFields.ENTITIES), BELONGING("weapon", StoryFields.WEAPONS), LOCATION("place", StoryFields.PLACES);

        public final String key, list;

        Kind(String key, String list) {
            this.key = key;
            this.list = list;
        }
    }

    /** The story's files can't be read as a story; the message says why, for the writer. */
    final class Unreadable extends RuntimeException {
        private static final long serialVersionUID = 1L;

        public Unreadable(String why) { super(why); }
    }

    /** Its title, and how much of everything it holds. */
    Map<String, Object> overview(Path story);

    /** The chapters in reading order, each with its number, scenes and words; and the arcs and sub-arcs over them. */
    Map<String, Object> chapters(Path story);

    /** One chapter with everything written on it, and who and what is set where in it. */
    Map<String, Object> chapter(Path story, String id);

    /** Every scene in reading order, without its text. */
    List<Map<String, Object>> scenes(Path story);

    /** One scene, with its text and snapshots. */
    Map<String, Object> scene(Path story, String chapter, String id);

    /** The characters, belongings or locations, and the groups they are in. */
    Map<String, Object> things(Path story, Kind kind);

    /** One of them, with everything written on it. */
    Map<String, Object> thing(Path story, Kind kind, String id);

    /** Who is where from which chapter on, as set on the chart. */
    Map<String, Object> positions(Path story);

    /** The callbacks between chapters, the relationships, and where each stands on the Connections view. */
    Map<String, Object> connections(Path story);

    /** The storylines. */
    List<Object> storylines(Path story);

    /** The maps, and the writer's own pieces for them. */
    Map<String, Object> maps(Path story);

    /** The story's filters, and the columns of the details panel. */
    Map<String, Object> settings(Path story);
}
