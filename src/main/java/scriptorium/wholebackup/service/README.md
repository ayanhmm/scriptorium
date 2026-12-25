# wholebackup/service

`WholeBackupService` puts it together (one job at a time). `BackupMaking` (the zip, checked before it gets its name), `BackupReading` and `ZipRules` (what a sent backup may hold), `Unpacking` (sizes and checksums), `BackupPutBack` (each story whole or not at all; replace keeps the story here first, as Restore does; the repair at start), `Faults` (stops part way, for the checks only: `SCRIPTORIUM_BACKUP_FAULT`).
