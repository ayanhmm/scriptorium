package scriptorium.wholebackup.service;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.zip.CRC32;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** Unpacking one file of a backup: never more bytes than its list says (more is a zip bomb), and its checksum must match. */
final class Unpacking {
    private Unpacking() {}

    /** More bytes came out than the list said: the whole backup is refused. */
    static final class TooLarge extends IOException {
        private static final long serialVersionUID = 1L;

        TooLarge(String name) { super("more bytes than its list says: " + name); }
    }

    /** Copies the entry to out (or only reads it, when out is null). A damaged file is an IOException; one larger than said, TooLarge. */
    static void copy(ZipFile zip, String name, long said, OutputStream out) throws IOException {
        ZipEntry e = zip.getEntry(name);
        if (e == null) throw new IOException("missing: " + name);
        CRC32 crc = new CRC32();
        long n = 0;
        try (InputStream in = zip.getInputStream(e)) {
            byte[] buf = new byte[65536];
            for (int r; (r = in.read(buf)) > 0; ) {
                n += r;
                if (n > said) throw new TooLarge(name);
                crc.update(buf, 0, r);
                if (out != null) out.write(buf, 0, r);
            }
        } catch (java.util.zip.ZipException bad) {
            throw new IOException("damaged: " + name, bad);
        }
        if (n != said || (e.getCrc() != -1 && crc.getValue() != e.getCrc())) throw new IOException("damaged: " + name);
    }

    /** A small file of the backup (data.json, the list), whole; null when it is damaged or larger than most. */
    static byte[] small(ZipFile zip, String name, long said, long most) throws IOException {
        if (said > most) return null;
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        try {
            copy(zip, name, said, out);
        } catch (TooLarge t) {
            throw t;
        } catch (IOException damaged) {
            return null;
        }
        return out.toByteArray();
    }
}
