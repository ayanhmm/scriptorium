package testsupport;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/**
 * One HTTP/1.1 request on a plain socket, as Python's http.client sends it: any method, any headers (Host too, which Java's
 * HttpClient refuses), raw bytes. The answer is read by its Content-Length, chunk by chunk, or to the end.
 */
public final class RawHttp {
    private RawHttp() {}

    public static Answer send(int port, String method, String path, byte[] body, Map<String, String> headers) throws IOException {
        return send("127.0.0.1", port, method, path, body, headers, 20_000);
    }

    public static Answer send(String host, int port, String method, String path, byte[] body, Map<String, String> headers, int timeoutMs) throws IOException {
        try (Socket s = new Socket(host, port)) {
            s.setSoTimeout(timeoutMs);
            Map<String, String> h = new LinkedHashMap<>();
            boolean hasHost = headers.keySet().stream().anyMatch(k -> k.equalsIgnoreCase("Host"));
            if (!hasHost) h.put("Host", "127.0.0.1:" + port);
            h.put("Accept-Encoding", "identity");
            if (body != null || method.equals("POST") || method.equals("PUT") || method.equals("PATCH")) h.put("Content-Length", String.valueOf(body == null ? 0 : body.length));
            headers.forEach(h::put);
            StringBuilder head = new StringBuilder(method).append(' ').append(path).append(" HTTP/1.1\r\n");
            h.forEach((k, v) -> head.append(k).append(": ").append(v).append("\r\n"));
            head.append("\r\n");
            OutputStream out = s.getOutputStream();
            out.write(head.toString().getBytes(StandardCharsets.ISO_8859_1));
            if (body != null) out.write(body);
            out.flush();
            return read(s.getInputStream(), method.equals("HEAD"));
        }
    }

    static Answer read(InputStream in, boolean head) throws IOException {
        String status = line(in);
        if (status == null) throw new IOException("the connection closed without an answer");
        String[] parts = status.split(" ", 3);
        int code = Integer.parseInt(parts[1]);
        Map<String, String> headers = new LinkedHashMap<>();
        String l;
        while ((l = line(in)) != null && !l.isEmpty()) {
            int c = l.indexOf(':');
            if (c > 0) headers.put(l.substring(0, c).strip().toLowerCase(Locale.ROOT), l.substring(c + 1).strip());
        }
        byte[] body;
        if (head || code == 204 || code == 304 || (code >= 100 && code < 200)) body = new byte[0];
        else if ("chunked".equalsIgnoreCase(headers.get("transfer-encoding"))) body = chunked(in);
        else if (headers.containsKey("content-length")) body = in.readNBytes(Integer.parseInt(headers.get("content-length")));
        else body = in.readAllBytes();
        return new Answer(code, headers, body);
    }

    private static byte[] chunked(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        while (true) {
            String size = line(in);
            if (size == null) break;
            int semi = size.indexOf(';');
            int n = Integer.parseInt((semi < 0 ? size : size.substring(0, semi)).strip(), 16);
            if (n == 0) {
                String t;
                while ((t = line(in)) != null && !t.isEmpty()) { /* trailers */ }
                break;
            }
            b.write(in.readNBytes(n));
            line(in);
        }
        return b.toByteArray();
    }

    /** One line without its CRLF, or null at the end. */
    private static String line(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) >= 0) {
            if (c == '\n') break;
            if (c != '\r') b.write(c);
        }
        if (c < 0 && b.size() == 0) return null;
        return b.toString(StandardCharsets.ISO_8859_1);
    }
}
