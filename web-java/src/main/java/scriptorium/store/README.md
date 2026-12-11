# store

Files on disk, whole or not at all, never through a shortcut: `Disk`, `FileTrees` (whole folders), `ReadCounter` (the checks count reads).
`dao/`: one class for each kind of thing kept, the only place that knows where it lives. Each belongs to one feature; only that feature uses it.
