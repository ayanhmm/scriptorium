package testsupport;

/** One group of checks. */
@FunctionalInterface
public interface Group {
    void run(Checks c) throws Exception;
}
