#!/bin/bash
# Double-click in Finder to start Scriptorium in Java (it opens in your browser). Close this window to stop it.
cd "$(dirname "$0")"
exec ./run.sh --open
