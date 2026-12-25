# store/dao/backup

The files of `wholebackup`: `WholeBackupDao` (made backups in `.settings/backups/`, sent ones in `.settings/backup-incoming/`, stories read back put together in `.reading-backup/<token>/new/` and the ones they replace moved aside to `…/old/`; a story's files to back up; the settings files), and `ZipListing`, which reads a zip's own list byte by byte (names, sizes, shortcuts; ZIP64 too).
