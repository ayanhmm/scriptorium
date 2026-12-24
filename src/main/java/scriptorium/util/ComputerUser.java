package scriptorium.util;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.TimeUnit;

/** Who is using this computer: saved with each change, so people sharing a story see who changed what. */
public final class ComputerUser {
    private ComputerUser() {}

    private static final int MOST_SECONDS = 6;   // (a company's Windows may ask a server for the name)

    /** The user's full name (as the computer shows it), or their account's name; SCRIPTORIUM_WRITER instead, when it is set. */
    public static String name() {
        String fixed = System.getenv("SCRIPTORIUM_WRITER");   // (the checks name the writer Tester)
        if (fixed != null && !fixed.isBlank()) return fixed.strip();
        String full = said(nameCommand(Computer.WINDOWS));
        return full.isEmpty() ? System.getProperty("user.name", "") : full;
    }

    /** No double quotes in the Windows one: Java and PowerShell do not agree on how they are passed on. */
    static List<String> nameCommand(boolean windows) {
        return windows ? List.of("powershell", "-NoProfile", "-NonInteractive", "-Command",
                "[Console]::OutputEncoding=[Text.Encoding]::UTF8;([adsi]('WinNT://'+$env:USERDOMAIN+'/'+$env:USERNAME+',user')).FullName") : List.of("id", "-F");
    }

    /** What the command answers, or "" when it can't, says nothing or takes too long. */
    private static String said(List<String> command) {
        try {
            Process p = new ProcessBuilder(command).redirectError(ProcessBuilder.Redirect.DISCARD).start();
            p.getOutputStream().close();
            if (!p.waitFor(MOST_SECONDS, TimeUnit.SECONDS)) {
                p.destroyForcibly();
                return "";
            }
            String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8).replace("\uFEFF", "").strip();
            return p.exitValue() == 0 && out.indexOf('\n') < 0 ? out : "";
        } catch (IOException e) {
            return "";
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return "";
        }
    }
}
