package scriptorium.link.api;

import java.io.IOException;

/** The secret in the link that opens the app: only a browser that opened that link may use it. */
public interface SecretLink {
    /** The secret now in force. */
    String secret();

    /** Makes another one: the link before it stops working at once. When it can't be kept, nothing changes. */
    String renew() throws IOException;
}
