package scriptorium.link.service;

import scriptorium.link.api.SecretLink;
import scriptorium.store.dao.app.SecretLinkDao;
import scriptorium.util.Log;

import java.io.IOException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.regex.Pattern;

/** The secret kept from an earlier start, or a new one: 24 random bytes. Anything else in the file is not trusted. */
public final class SecretLinkService implements SecretLink {
    private static final Pattern MADE_HERE = Pattern.compile("[A-Za-z0-9_-]{32}");

    private final SecretLinkDao dao;
    private volatile String secret;

    public SecretLinkService(SecretLinkDao dao) {
        this.dao = dao;
        String kept = dao.kept();
        if (MADE_HERE.matcher(kept).matches()) {
            secret = kept;
            return;
        }
        secret = made();
        try {
            dao.keep(secret);
        } catch (IOException e) {
            Log.info("The link could not be kept, so the next start will have another one.");
        }
    }

    private static String made() {
        byte[] b = new byte[24];
        new SecureRandom().nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    @Override public String secret() { return secret; }

    @Override
    public synchronized String renew() throws IOException {
        String next = made();
        dao.keep(next);
        secret = next;
        return next;
    }
}
