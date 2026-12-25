#!/bin/bash
# The writing desk on its own (item 30): runs Scriptorium on a stories folder of its own (this folder's user-data/) with only the writing desk
# in the left menu, and Settings.   ./start.sh [port]   (default 7474, or any free one if that is busy; needs Java 21+, like Scriptorium)
# NO_OPEN=1 ./start.sh: don't open the browser. Scriptorium itself can run at the same time.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "$HERE/../.." && pwd)"   # Scriptorium: an add-on sits directly in its user-additional-features/
if [ "$(basename "$(dirname "$HERE")")" != "user-additional-features" ] || [ ! -f "$APP/run.sh" ]; then
  echo "Put this folder directly in Scriptorium/user-additional-features/ (not in a folder inside it), then run it again."; exit 1
fi
. "$HERE/../addon-start.sh" writing-desk 7474 "$@"   # the rest is the same for every add-on
