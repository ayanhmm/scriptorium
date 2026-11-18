#!/bin/bash
# Runs Scriptorium in your web browser (this Mac only). Close this window, or press Ctrl+C, to stop it.
cd "$(dirname "$0")" || exit 1
if [ ! -f scriptorium.py ]; then python3 app-src/build.py >/dev/null 2>&1; fi
python3 scriptorium.py --serve
