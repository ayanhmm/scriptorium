# Windows

The owner's rule (2026-12-24): everything works on Windows too, with full capability.

## Where the differences live
| What | Where | On Windows |
|---|---|---|
| Starting and building | `run.bat`, `start.bat`, `src/main/windows/` (`find-java.bat`, `AppBuilder.java`) | The same options, memory and classes as `run.sh` |
| Line ends | `.gitattributes` | Plain ones everywhere, Windows' own in `.bat` files |
| The kind of computer, opening the browser, the words of the pages | `util/Computer` | `rundll32`; `forWindows` changes the pages' own text once, when the app starts, before any story is put in |
| The user's name | `util/ComputerUser` | Asked of PowerShell while the app starts (6 seconds at most), else the account's name |
| Names Windows refuses | `util/FileNames` | A new story's folder is never one (on any computer); an address with one is 404 |
| Shortcuts | `store/Links` | Symbolic links and junctions. OneDrive's folders look like junctions to Java, so where a folder really is decides |
| Files held by another program | `store/Busy` (used by `Disk`) | Tried again for about two seconds; a missing file is no reason to wait |
| Deleting a story | `store/Trash` | Recycle Bin, or `deleted-stories/` beside the stories. Windows deletes for good, without a word, what the bin can't take, so a copy is kept until the story is seen in the bin |
| Paths inside a story | `Disk.inside` | Always with `/` |

`SCRIPTORIUM_COMPUTER=windows` (with a scratch folder and port) shows the Windows words and choices on a Mac.

## Checks
- On any computer: Java groups `windows_start`, `windows_words`, `windows_files`; server group `windows`.
- On a real Windows (`.github/workflows/windows.yml`, every push to main): `src/test/windows/start-check.ps1`, the Java groups (`WindowsOnly.java` tries a real junction, a held file and the Recycle Bin), and the server groups that need nothing of a Mac.

## Not tried yet (no Windows computer here)
At the next push GitHub shows: `run.bat` and `find-java.bat`, junctions, a held file, the Recycle Bin, the server on Windows.

Only a person at a Windows PC can try:
- `start.bat` by a double-click, with and without Java installed, and the browser opening by itself.
- A deleted story in the Recycle Bin, and *Restore* there.
- The name on saves, with a local, a Microsoft and a company account.
- The keys in Chrome, Edge and Firefox: Alt+E and Alt+F also open a browser's own menu.
- A stories folder in OneDrive or Google Drive while two computers save; one with very long paths.
- The page checks in a Windows browser (they run on Linux and on the Mac).
