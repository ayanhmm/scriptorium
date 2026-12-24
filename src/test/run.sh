#!/bin/bash
# The one command for Scriptorium's checks. Everything runs on scratch folders; user-data/ is never touched.
#   src/test/run.sh                  every check: the Java groups, the server's checks, the page's checks
#   src/test/run.sh java [group …]   only the Java groups (layout_guard, read_counts)
#   src/test/run.sh --changed        the Java groups, then the other checks for what changed
set -e
cd "$(dirname "$0")/../.."
if [ -z "$JAVA_HOME" ]; then JAVA_HOME="$(/usr/libexec/java_home -v 21+ 2>/dev/null || true)"; fi
PY=/usr/local/bin/python3; [ -x "$PY" ] || PY=python3   # (the Mac's Python with Pillow, else the one on the PATH)
[ -x "$PY" ] || PY=python3
SEP=":"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/scriptorium-java-run-XXXXXX")"
case "$(uname -s)" in MINGW*|MSYS*) WORK="$(cygpath -m "$WORK")"; SEP=";"; PY=python ;; esac   # (Git's bash on Windows: Java wants Windows' own paths)
trap 'rm -rf "$WORK"' EXIT

java_checks() {
  SCRIPTORIUM_CLASSES="$WORK/app" ./run.sh --build-only
  mkdir -p "$WORK/test"
  find src/test/java -name '*.java' -print0 | xargs -0 "$JAVA_HOME/bin/javac" --release 21 -Xlint:all -Werror -encoding UTF-8 -cp "$WORK/app" -d "$WORK/test"
  "$JAVA_HOME/bin/java" $JAVA_TEST_OPTS -Dscriptorium.home="$PWD" -Dscriptorium.classes="$WORK/app" -cp "$WORK/app$SEP$WORK/test" scriptorium.AllTests "$@"
}

case "$1" in
  java) shift; java_checks "$@" ;;
  --changed) java_checks; "$PY" src/test/checks/api_test.py --changed; "$PY" src/test/checks/page_test.py --changed ;;
  "") java_checks; "$PY" src/test/checks/api_test.py; "$PY" src/test/checks/page_test.py ;;
  *) echo "usage: src/test/run.sh [java [group …] | --changed]"; exit 2 ;;
esac
