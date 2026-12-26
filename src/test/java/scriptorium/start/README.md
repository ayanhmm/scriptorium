# start

Starting the app: `RunScriptTest` (run.sh stays quick).

The add-ons that start on their own: `AddonStartTest` (group `addon_start`, item 30) runs each `start.sh` for real on a copy of the app, all at once beside Scriptorium itself, and checks the `start.bat` files as `windows_start` checks `run.bat`.

`CliTest` (group `cli`): the command line's `--list`, `--viewable` and `--story`, with no server.
