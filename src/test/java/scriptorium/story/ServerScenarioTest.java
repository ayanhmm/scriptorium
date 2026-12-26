package scriptorium.story;

import testsupport.Checks;

/**
 * Test group: server. The local server's own scenario (the one the Python server passed), run against the Java server on a
 * scratch library, talked to like a browser would: saves, every file-by-file op, versions, turns, presence, suggestions.
 * The parts, in order: ServerScenarioOpen, ServerScenarioSaves, ServerScenarioTurns, ServerScenarioCopies, ServerScenarioLayouts.
 */
public final class ServerScenarioTest {
    private ServerScenarioTest() {}

    public static void run(Checks c) throws Exception {
        try (ServerScenario x = new ServerScenario()) {
            ServerScenarioOpen.run(c, x);
            ServerScenarioSaves.run(c, x);
            ServerScenarioTurns.run(c, x);
            ServerScenarioCopies.run(c, x);
            ServerScenarioLayouts.run(c, x);
        }
    }
}
