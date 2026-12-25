# web/backup

`BackupRoute`: Site Settings ▸ Storage's addresses, `/api/backup/…` (make, file, inspect, read), all behind the secret and counted as heavy work by `RateLimit`. A backup sent back in is read a little at a time: `Router` hands it over before reading any body (its "streaming" routes). The work is in `wholebackup`.
