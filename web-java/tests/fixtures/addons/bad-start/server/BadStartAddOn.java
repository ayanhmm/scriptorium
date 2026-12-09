package scriptorium;

/** A test add-on whose server part fails when it starts (only for the checks: review 2026-12-09 #18). */
public final class BadStartAddOn implements AddOns.Server {
    @Override
    public void start(App app) { throw new IllegalStateException("this test add-on fails on purpose"); }
}
