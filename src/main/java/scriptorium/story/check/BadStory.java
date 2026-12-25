package scriptorium.story.check;

/** This can't be taken as a story; the message says why, for the writer. */
public final class BadStory extends RuntimeException {
    private static final long serialVersionUID = 1L;

    BadStory(String why) { super(why); }
}
