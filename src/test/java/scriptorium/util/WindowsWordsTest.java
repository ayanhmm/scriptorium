package scriptorium.util;

import testsupport.Checks;

import java.util.List;

/** Test group: windows_words. */
public final class WindowsWordsTest {
    private WindowsWordsTest() {}

    public static void run(Checks c) {
        c.check("the keys are written as Windows writes them", Computer.forWindows("⌘Z undoes it (⇧⌘Z, ⌥E, ⌥−, ⌥-click, ⇧-click)").equals("Ctrl+Z undoes it (Ctrl+Shift+Z, Alt+E, Alt+−, Alt-click, Shift-click)"),
                Computer.forWindows("⌘Z undoes it (⇧⌘Z, ⌥E, ⌥−, ⌥-click, ⇧-click)"));
        c.check("the Trash is the Recycle Bin, Finder is File Explorer", Computer.forWindows("to the Trash? Show in Finder").equals("to the Recycle Bin? Show in File Explorer"));
        c.check("text with none of that is left alone", Computer.forWindows("A $1 \\ story + 2").equals("A $1 \\ story + 2"));
        c.check("the kind of computer is known by its name", Computer.kind(null, "Windows 11").equals("windows") && Computer.kind("", "Mac OS X").equals("mac") && Computer.kind(null, "Linux").equals("linux") && Computer.kind("windows", "Mac OS X").equals("windows"));
        String url = "http://scriptorium.localhost:8766/?t=a-b_c";
        c.check("each kind opens the browser in its own way, with the whole link", Computer.pageCommand("windows", url).equals(List.of("rundll32", "url.dll,FileProtocolHandler", url))
                && Computer.pageCommand("mac", url).equals(List.of("open", url)) && Computer.pageCommand("linux", url).equals(List.of("xdg-open", url)));
        c.check("the question for the user's name has no double quotes (they get lost on the way to PowerShell)", ComputerUser.nameCommand(true).stream().noneMatch(p -> p.contains("\"")));
        c.check("names Windows keeps for itself are known, whatever their letters or ending", List.of("con", "AUX", "nul.json", "Com1", "lpt9.txt").stream().allMatch(FileNames::reserved)
                && List.of("console", "com", "com10", "a-con", "m1.json").stream().noneMatch(FileNames::reserved));
        c.check("names Windows can't hold are known", List.of("a?", "a:b", "tale.", "tale ", "con", "", "a|b").stream().noneMatch(FileNames::fineOnWindows)
                && List.of("tale", "The Salt Road", "रामायण (old) — notes", "a.b").stream().allMatch(FileNames::fineOnWindows));
        if (System.getProperty("os.name").startsWith("Windows")) c.check("Windows says who is using it", !ComputerUser.name().isBlank());
    }
}
