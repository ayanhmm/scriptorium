# restore

Settings ▸ Restore a previous version… in a browser: going back to one of a story's backups, as a whole.

- `api/Restores`: the list, the restore, the restore mark and the repair at start.
- `service/`: the steps, in this order: refuse a shortcut, take the save turn, copy the backup beside the story (`.restoring`) and check it, keep the current version (`-before-restore`), swap the files through `.restoring-old` (with a manifest), rename it `.restoring-done` (the point of no return), record each changed file in `versions/`, update `card.json`, write the restore mark, clean up. At start, `RestoreRepair` puts a story back from `.restoring-old`, or finishes one left at `.restoring-done`.
- The file work is in `store/dao/RestoreDao` and `store/dao/BackupReadDao`. Images are never touched.

The page side is `static/page/js/saving/restore.js`. How a failed restore is undone: [docs/creation-context/features/saving-and-sharing.md](../../../../../docs/creation-context/features/saving-and-sharing.md).
