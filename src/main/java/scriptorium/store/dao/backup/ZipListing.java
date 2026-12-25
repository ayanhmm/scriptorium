package scriptorium.store.dao.backup;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.FileChannel;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.List;

/**
 * The list at the end of a zip (its central directory), read byte by byte, so that nothing about an entry is hidden:
 * its exact name, its sizes as the zip says them, and whether it is a shortcut (symbolic link). Java's own ZipFile says
 * none of the last. ZIP64 (over 65,535 entries or 4 GB) is read too. Nothing is unpacked here.
 */
public final class ZipListing {
    private ZipListing() {}

    /** One entry: its name, its sizes as the zip claims them, and whether a Unix zip marked it a symbolic link. */
    public record Entry(String name, long size, long packed, boolean link) {}

    /** The zip is not one this reads (no list at its end, a broken list, or a name that isn't UTF-8). */
    public static final class Bad extends IOException {
        private static final long serialVersionUID = 1L;

        Bad(String why) { super(why); }
    }

    private static final int END = 0x06054b50, END64 = 0x06064b50, LOCATOR = 0x07064b50, ENTRY = 0x02014b50;
    private static final long MOST_LISTING = 256L * 1024 * 1024;

    /** Every entry, in the order the list has them; at most {@code most} (more is Bad: refused before anything is read). */
    public static List<Entry> read(Path zip, long most) throws IOException {
        try (FileChannel ch = FileChannel.open(zip, StandardOpenOption.READ)) {
            long len = ch.size();
            int tail = (int) Math.min(len, 22 + 65535);
            ByteBuffer t = at(ch, len - tail, tail);
            int end = -1;
            for (int i = tail - 22; i >= 0; i--) if (t.getInt(i) == END) { end = i; break; }
            if (end < 0) throw new Bad("no list of entries at the end");
            long count = t.getShort(end + 10) & 0xffff, size = t.getInt(end + 12) & 0xffffffffL, start = t.getInt(end + 16) & 0xffffffffL;
            if ((count == 0xffff || size == 0xffffffffL || start == 0xffffffffL) && end >= 20 && t.getInt(end - 20) == LOCATOR) {
                long at64 = t.getLong(end - 12);
                if (at64 < 0 || at64 + 56 > len) throw new Bad("a broken ZIP64 end");
                ByteBuffer e = at(ch, at64, 56);
                if (e.getInt(0) != END64) throw new Bad("a broken ZIP64 end");
                count = e.getLong(32);
                size = e.getLong(40);
                start = e.getLong(48);
            }
            if (count > most) throw new Bad("too many entries (" + count + ")");
            if (start < 0 || size < 0 || size > MOST_LISTING || start + size > len) throw new Bad("a broken list of entries");
            return entries(at(ch, start, (int) size), count);
        }
    }

    private static List<Entry> entries(ByteBuffer b, long count) throws Bad {
        List<Entry> out = new ArrayList<>();
        int p = 0;
        for (long n = 0; n < count; n++) {
            if (p + 46 > b.limit() || b.getInt(p) != ENTRY) throw new Bad("a broken list of entries");
            int madeBy = b.getShort(p + 4) & 0xffff, nameLen = b.getShort(p + 28) & 0xffff, extraLen = b.getShort(p + 30) & 0xffff, noteLen = b.getShort(p + 32) & 0xffff;
            long packed = b.getInt(p + 20) & 0xffffffffL, size = b.getInt(p + 24) & 0xffffffffL, attrs = b.getInt(p + 38) & 0xffffffffL;
            if (p + 46 + nameLen + extraLen + noteLen > b.limit()) throw new Bad("a broken list of entries");
            byte[] raw = new byte[nameLen];
            b.get(p + 46, raw);
            String name = utf8(raw);
            long[] big = zip64(b, p + 46 + nameLen, extraLen, size == 0xffffffffL, packed == 0xffffffffL);
            if (big[0] >= 0) size = big[0];
            if (big[1] >= 0) packed = big[1];
            boolean unix = (madeBy >> 8) == 3, link = unix && ((attrs >>> 16) & 0170000) == 0120000;
            out.add(new Entry(name, size, packed, link));
            p += 46 + nameLen + extraLen + noteLen;
        }
        return out;
    }

    /** The real sizes from a ZIP64 extra field, where the list says 0xffffffff ({size, packed}; -1 where not given). */
    private static long[] zip64(ByteBuffer b, int at, int len, boolean wantSize, boolean wantPacked) {
        long[] out = {-1, -1};
        for (int q = at; q + 4 <= at + len; ) {
            int id = b.getShort(q) & 0xffff, n = b.getShort(q + 2) & 0xffff;
            if (id == 1) {
                int r = q + 4;
                if (wantSize && r + 8 <= q + 4 + n) { out[0] = b.getLong(r); r += 8; }
                if (wantPacked && r + 8 <= q + 4 + n) out[1] = b.getLong(r);
            }
            q += 4 + n;
        }
        return out;
    }

    private static String utf8(byte[] raw) throws Bad {
        try {
            return StandardCharsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT).decode(ByteBuffer.wrap(raw)).toString();
        } catch (CharacterCodingException e) {
            throw new Bad("a name that isn't UTF-8");
        }
    }

    private static ByteBuffer at(FileChannel ch, long pos, int n) throws IOException {
        if (pos < 0) throw new Bad("too short to be a zip");
        ByteBuffer b = ByteBuffer.allocate(n).order(ByteOrder.LITTLE_ENDIAN);
        while (b.hasRemaining()) if (ch.read(b, pos + b.position()) < 0) throw new Bad("too short to be a zip");
        return b.flip().order(ByteOrder.LITTLE_ENDIAN);
    }
}
