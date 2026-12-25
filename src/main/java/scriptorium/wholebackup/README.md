# wholebackup

Site Settings ▸ Storage: **Back up everything** (every story in one zip) and **Read a backup back** (a preview, then each story kept beside, put in place of the one here, or skipped).

- `api/WholeBackups`: what can be asked.
- `service/`: the work. `BackupMaking` writes the zip to a .part name a file at a time, each story under its save turn, then reads it through and checks it before renaming it. `BackupReading` checks a sent zip whole (`ZipRules`: no `..`, absolute paths, shortcuts, names Windows can't use, names that differ only by case, too many files, zip bombs) and names a damaged story. `BackupPutBack` puts each story back whole or not at all, and repairs a read that stopped part way. `Unpacking` never unpacks more than a file's list says, and checks its checksum.
- The files are in `store/dao/backup/` (`WholeBackupDao`, `ZipListing`); the addresses are `web/BackupRoute` (`/api/backup/…`, heavy work for `RateLimit`).

A backup holds `scriptorium-backup.json` (its list), `stories/<folder>/…`, and, when ticked, `settings/` (never the port). Left out: locks, presence files, dot files, temporary files, logs, shortcuts, the secret, and, when asked, the old versions (`versions/`, `backups/`).

Tests: server group `backup` (`src/test/checks/backup_checks.py`); Java group `zip_rules`.
