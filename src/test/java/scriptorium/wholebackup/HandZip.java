package scriptorium.wholebackup;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.CRC32;
import java.util.zip.Deflater;

/**
 * Zips made by hand for the "backup" group, as Python's zipfile writes them: any name (an absolute one, a backslash, the same
 * name twice), an entry a Unix zip marks as a symbolic link, packed or stored. Java's ZipOutputStream refuses some of these.
 */
final class HandZip {
    private HandZip() {}

    /** One file of the zip: its name, its bytes, whether it is marked a symbolic link (those are stored, as zipfile stores a ZipInfo). */
    record Entry(String name, byte[] data, boolean link) {}

    static Entry file(String name, String text) { return new Entry(name, text.getBytes(StandardCharsets.UTF_8), false); }

    static Entry file(String name, byte[] data) { return new Entry(name, data, false); }

    /** An entry a Unix zip marks as a symbolic link. */
    static Entry link(String name, String target) { return new Entry(name, target.getBytes(StandardCharsets.UTF_8), true); }

    /** A packed zip, with Scriptorium's list first unless manifest is false. */
    static byte[] zipOf(List<Entry> entries, boolean manifest) { return zip(entries, manifest, false); }

    static byte[] zipOf(List<Entry> entries) { return zip(entries, true, false); }

    /** As zipOf, every file stored (not packed), so one byte can be damaged on purpose. */
    static byte[] storedZip(List<Entry> entries) { return zip(entries, true, true); }

    private static byte[] zip(List<Entry> given, boolean manifest, boolean stored) {
        List<Entry> entries = new ArrayList<>();
        if (manifest) entries.add(file("scriptorium-backup.json", BackupKit.MANIFEST));
        entries.addAll(given);
        ByteArrayOutputStream out = new ByteArrayOutputStream(), list = new ByteArrayOutputStream();
        for (Entry e : entries) {
            byte[] name = e.name().getBytes(StandardCharsets.UTF_8);
            boolean pack = !stored && !e.link();
            byte[] body = pack ? deflate(e.data()) : e.data();
            CRC32 crc = new CRC32();
            crc.update(e.data());
            int flags = e.name().chars().anyMatch(ch -> ch > 127) ? 0x800 : 0, method = pack ? 8 : 0, offset = out.size();
            ByteBuffer h = le(30 + name.length);
            h.putInt(0x04034b50).putShort((short) 20).putShort((short) flags).putShort((short) method).putShort((short) 0).putShort((short) 0x21)
                    .putInt((int) crc.getValue()).putInt(body.length).putInt(e.data().length).putShort((short) name.length).putShort((short) 0).put(name);
            out.writeBytes(h.array());
            out.writeBytes(body);
            long attrs = (e.link() ? 0120777L : 0600L) << 16;
            ByteBuffer c = le(46 + name.length);
            c.putInt(0x02014b50).putShort((short) (3 << 8 | 20)).putShort((short) 20).putShort((short) flags).putShort((short) method).putShort((short) 0).putShort((short) 0x21)
                    .putInt((int) crc.getValue()).putInt(body.length).putInt(e.data().length).putShort((short) name.length).putShort((short) 0).putShort((short) 0)
                    .putShort((short) 0).putShort((short) 0).putInt((int) attrs).putInt(offset).put(name);
            list.writeBytes(c.array());
        }
        int start = out.size();
        out.writeBytes(list.toByteArray());
        ByteBuffer end = le(22);
        end.putInt(0x06054b50).putShort((short) 0).putShort((short) 0).putShort((short) entries.size()).putShort((short) entries.size())
                .putInt(list.size()).putInt(start).putShort((short) 0);
        out.writeBytes(end.array());
        return out.toByteArray();
    }

    private static ByteBuffer le(int n) { return ByteBuffer.allocate(n).order(ByteOrder.LITTLE_ENDIAN); }

    /** Raw deflate (no zlib wrapper), as a zip packs a file. */
    static byte[] deflate(byte[] data) {
        Deflater d = new Deflater(Deflater.DEFAULT_COMPRESSION, true);
        d.setInput(data);
        d.finish();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[65536];
        while (!d.finished()) out.write(buf, 0, d.deflate(buf));
        d.end();
        return out.toByteArray();
    }

    /** How many bytes zlib packs these into (zlib.compress). */
    static int zlibSize(byte[] data) {
        Deflater d = new Deflater();
        d.setInput(data);
        d.finish();
        byte[] buf = new byte[65536];
        int n = 0;
        while (!d.finished()) n += d.deflate(buf);
        d.end();
        return n;
    }
}
