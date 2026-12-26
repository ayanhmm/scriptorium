package scriptorium.story.pieces;

import scriptorium.fields.SaveMarks;
import scriptorium.fields.StoryFields;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Which file each of the story's lists is in, and what a file says about itself. */
final class Lists {
    /** Who saved a file, when, and which version it was built on: not part of the story. */
    static final Set<String> ABOUT_THE_FILE = Set.of(SaveMarks.BY, SaveMarks.AT, SaveMarks.PARENT, SaveMarks.MERGED);
    static final String MAPS = "index/maps.json";
    static final List<Map.Entry<String, List<String>>> IN = List.of(
            Map.entry("index/chapters.json", List.of(StoryFields.MOMENTS, StoryFields.ARCS, StoryFields.SUBARCS)),
            Map.entry("index/cast.json", List.of(StoryFields.GROUPS, StoryFields.ENTITIES)),
            Map.entry("index/places.json", List.of(StoryFields.PLACES)),
            Map.entry("index/belongings.json", List.of(StoryFields.WEAPONS)),
            Map.entry("index/storylines.json", List.of(StoryFields.PLOTLINES)),
            Map.entry("index/links.json", List.of(StoryFields.LINKS, StoryFields.RELATIONS, StoryFields.RELPOS)),
            Map.entry(MAPS, List.of("maps", "mapPieces")));

    private Lists() {}

    static Map<String, Object> withoutAbout(Map<String, Object> file) {
        Map<String, Object> out = new LinkedHashMap<>(file);
        out.keySet().removeAll(ABOUT_THE_FILE);
        return out;
    }
}
