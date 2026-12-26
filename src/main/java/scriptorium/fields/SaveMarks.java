package scriptorium.fields;

/** The marks every saved file carries: who saved it and when, the fingerprints it was built on, and a removal's own mark. */
public final class SaveMarks {
    private SaveMarks() {}

    public static final String BY = "_by";
    public static final String AT = "_at";
    public static final String PARENT = "_parent";
    public static final String MERGED = "_merged";
    public static final String REMOVED = "_removed";
}
