# store

Files on disk, whole or not at all, never through a shortcut: `Disk` (also opened to read or write a little at a time, for a backup of everything), `FileTrees` (whole folders), `ReadCounter` (the checks count reads). `Links` (is it a shortcut: symbolic links and Windows' junctions), `Busy` (a file another program holds is tried again on Windows), `Trash` (where a deleted story goes).
`dao/`: one class for each kind of thing kept, the only place that knows where it lives. Each belongs to one feature; only that feature uses it.
