package scriptorium;

import scriptorium.addons.plugin.AddOnHost;
import scriptorium.addons.plugin.AddOnServer;

/** A test add-on whose server part fails when it starts (only for the checks: review 2026-12-09 #18). */
public final class BadStartAddOn implements AddOnServer {
    @Override
    public void start(AddOnHost app) { throw new IllegalStateException("this test add-on fails on purpose"); }
}
