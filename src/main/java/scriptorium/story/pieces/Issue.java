package scriptorium.story.pieces;

import java.util.List;

/**
 * One thing two writers changed differently: which file, where in it (a field's name, or "#id:s1" for an item of a list), what each
 * has, and who the other is. What this writer has is kept until they choose. A side that has nothing is {@link #GONE}.
 */
public record Issue(String piece, List<String> path, Object mine, Object theirs, String by) {
    public static final Object GONE = Same.NONE;
}
