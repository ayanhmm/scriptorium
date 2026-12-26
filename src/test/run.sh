#!/bin/bash
# The one command for Scriptorium's checks. Everything runs on scratch folders; user-data/ is never touched.
#   src/test/run.sh                  every check: the Java groups, the server's checks, the page's checks
#   src/test/run.sh java [group …]   only the Java groups (layout_guard, read_counts)
#   src/test/run.sh server [group …] only the server's groups (also --changed, --list, --files a b …)
#   src/test/run.sh --changed        the Java groups, then the other checks for what changed since they last passed here
#   src/test/run.sh --files a b …    the Java groups, then the checks the test maps give these files (GitHub's runs on a PR)
#   src/test/run.sh --list --files a b …   only say which checks those files would run
#   src/test/run.sh --make-map [--partial | --check]   trace what each check runs into the test maps (src/test/checks/make_map.py)
set -e
cd "$(dirname "$0")/../.."
if [ -z "$JAVA_HOME" ]; then JAVA_HOME="$(/usr/libexec/java_home -v 21+ 2>/dev/null || true)"; fi
PY=/usr/local/bin/python3; [ -x "$PY" ] || PY=python3   # (the Mac's Python with Pillow, else the one on the PATH)
[ -x "$PY" ] || PY=python3
SEP=":"
APP="$PWD"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/scriptorium-java-run-XXXXXX")"
case "$(uname -s)" in MINGW*|MSYS*) WORK="$(cygpath -m "$WORK")"; APP="$(cygpath -m "$APP")"; SEP=";"; PY=python; JAVA_TEST_OPTS="$JAVA_TEST_OPTS -Dstdout.encoding=UTF-8 -Dstderr.encoding=UTF-8" ;; esac   # (Git's bash on Windows: Java wants Windows' own paths, and writes ✗ and other letters as ? unless told UTF-8)
trap 'rm -rf "$WORK"' EXIT

java_checks() {
  SCRIPTORIUM_CLASSES="$WORK/app" ./run.sh --build-only
  mkdir -p "$WORK/test"
  find src/test/java -name '*.java' -print0 | xargs -0 "$JAVA_HOME/bin/javac" --release 21 -Xlint:all -Werror -encoding UTF-8 -cp "$WORK/app" -d "$WORK/test"
  "$JAVA_HOME/bin/java" $JAVA_TEST_OPTS -Dscriptorium.home="$APP" -Dscriptorium.classes="$WORK/app" -cp "$WORK/app$SEP$WORK/test" scriptorium.AllTests "$@"
}

# the server's groups (src/test/java/scriptorium/ServerTests.java), built by java_checks or here
server_checks() {
  if [ ! -d "$WORK/test" ]; then
    SCRIPTORIUM_CLASSES="$WORK/app" ./run.sh --build-only
    mkdir -p "$WORK/test"
    find src/test/java -name '*.java' -print0 | xargs -0 "$JAVA_HOME/bin/javac" --release 21 -Xlint:all -Werror -encoding UTF-8 -cp "$WORK/app" -d "$WORK/test"
  fi
  TMPOPT=(); if [ -n "${TMPDIR:-}" ]; then TMPOPT=("-Djava.io.tmpdir=$TMPDIR"); fi   # (a list, so a folder with a space in its path stays one word)
  case "$(uname -s)" in MINGW*|MSYS*) TMPOPT=() ;; esac   # (Windows: Java's own temporary folder. Never name a variable here TMP: on Windows that is the temporary folder every program reads)
  "$JAVA_HOME/bin/java" $JAVA_TEST_OPTS "${TMPOPT[@]}" -Dscriptorium.home="$APP" -Dscriptorium.classes="$WORK/app" -cp "$WORK/app$SEP$WORK/test" scriptorium.ServerTests "$@"
}

export SCRIPTORIUM_PY="$PY"   # (the server group test_map runs its Python script with it)
case "$1" in
  java) shift; java_checks "$@" ;;
  server) shift; server_checks "$@" ;;
  --changed) java_checks; server_checks --changed; "$PY" src/test/checks/page_test.py --changed ;;
  --list) shift; [ "$1" = "--files" ] || { echo "usage: src/test/run.sh --list --files a b …"; exit 2; }
          server_checks --list "$@"; "$PY" src/test/checks/page_test.py --list "$@" ;;
  --files) java_checks; code=0
           server_checks "$@" || code=1
           "$PY" src/test/checks/page_test.py "$@" || code=1
           exit $code ;;
  --make-map) shift; exec "$PY" src/test/checks/make_map.py "$@" ;;
  "") java_checks; server_checks; "$PY" src/test/checks/page_test.py ;;
  *) echo "usage: src/test/run.sh [java [group …] | server [group …] | --changed | [--list] --files a b … | --make-map [--partial | --check]]"; exit 2 ;;
esac
