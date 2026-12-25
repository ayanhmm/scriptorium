package scriptorium.library.api;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/** One story's files as a whole, whichever layout it is kept in. */
public interface StoryFiles {
    /** The story's layout (meta.layout of data.json), or null. */
    Long layoutOf(Path story);

    /** Is the story kept in pieces (layout 4)? */
    boolean isSplit(Path story);

    /** The whole story of an older layout, its pieces put back in; null when data.json is not a story file. */
    Map<String, Object> readWhole(Path story);

    /** The whole story as the single-file text a backup is kept in; null for layout 4 (only the page puts that together). */
    String wholeText(Path story);

    /** Every file of a story kept in pieces, as {path: text}. */
    Map<String, String> allPieces(Path story);

    /** The same without the text and snapshots (they are only the larger part of a story): {path: text}. */
    Map<String, String> descriptions(Path story);

    /** One file of a story kept in pieces, or null when it isn't there (or isn't text, or is behind a shortcut). */
    String piece(Path story, String rel);

    /** A story in layout 4 as it goes to the page: its files and their stamps. lazy: without the text and snapshots. */
    Map<String, Object> piecesForPage(Path story, boolean lazy);

    /** Shortcuts (symbolic links) among a story's own files and folders, as paths inside it. */
    List<String> links(Path story);

    /** Why nothing may be read or written through this story's folder (it holds a shortcut), or null. */
    String refusal(Path story);

    /** An older layout's folders are cleared, before a fresh save writes the story again. */
    void clearOldPieces(Path story);

    /** Takes away the read-only copies of the page that older versions kept in each story folder. */
    void dropOldCopies(Path story);
}
