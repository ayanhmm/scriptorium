# config

What is set from outside the code, read once at start: `Config` (where things are, and this computer's settings: the built-in JSON in `src/main/resources/configs/`, an older `settings.txt`, then the owner's JSON in `<stories>/.settings/configs/`), `JsonSettings` (reads one settings JSON file, with the names of its fields), `StorageRules` (the story format's rules and limits). Where the user's guide is (`guideDir`, `/guide`): `docs/guide/`, or the folder in `SCRIPTORIUM_GUIDE` (the checks use one of their own). Uses only `util`.
