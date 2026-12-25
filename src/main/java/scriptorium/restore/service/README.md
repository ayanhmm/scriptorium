# restore/service

- `RestoreService`: puts the parts together (`api/Restores`); `markPutBack` gives a story read back from a backup of everything a new restore mark.
- `BackupList`: the backups offered, newest first, dated by their names; damaged ones, other formats and shortcuts left out.
- `RestoreSteps`: one restore, steps a to h, with the save turn held throughout.
- `RestoreSwap`: the swap through `.restoring-old` and its manifest, and putting the story back.
- `RestoreFinish`: the restore mark, the versions, the card and the cleaning up, after the swap.
- `RestoreRepair`: at start, a restore that stopped part way is undone or finished.
- `Faults`: for the checks only (`SCRIPTORIUM_RESTORE_FAULT`).

See [../README.md](../README.md).
