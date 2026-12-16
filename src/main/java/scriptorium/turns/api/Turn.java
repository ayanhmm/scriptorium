package scriptorium.turns.api;

import java.util.Map;

/** The answer to asking for a story's turn to save: a token when it is yours, otherwise who holds it ({by, until}). */
public record Turn(String token, Map<String, Object> busy) {
    public boolean taken() { return token != null; }
}
