#!/bin/bash
# What every add-on's start.sh does after its own checks (item 30, as in Pixel Studios): builds Scriptorium, then runs it as that
# one tool, on its own stories folder (the add-on's user-data/) and its own port.
#   . addon-start.sh <add-on id> <default port> [port]
# Read in by the start.sh (with "."), which has set -e on and has set HERE (the add-on's folder) and APP (Scriptorium).
# A port that is busy (Scriptorium itself, or this tool started twice) gives way to any free one: the link printed says which.
if [ -z "$HERE" ] || [ -z "$APP" ]; then echo "Run an add-on's own start.sh: this file is only the part they share."; exit 1; fi
PORT="${3:-$2}"
mkdir -p "$HERE/user-data"
OPEN=--open
[ -n "$NO_OPEN" ] && OPEN=--no-open
SCRIPTORIUM_TOOL="$1" SCRIPTORIUM_DATA_DIR="$HERE/user-data" exec "$APP/run.sh" --port "$PORT" "$OPEN"
