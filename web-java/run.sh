#!/bin/bash
# Build (only when the Java sources changed) and start Scriptorium in Java.   ./run.sh [--open] [--port N] [--no-open]
# Needs Java 21+ (javac). No libraries, no Maven: plain javac into build/classes.
# A build is made in a folder of its own and then swapped in, so a server already running from build/classes never finds
# it emptied, and a failed build leaves the old classes as they were. SCRIPTORIUM_CLASSES builds into (and runs from)
# another folder instead: the tests use their own. Each add-on's server part (user-additional-features/<folder>/server/*.java)
# is built with the app: an add-on folder added or taken away changes the list, so it is built again.
set -e
cd "$(dirname "$0")"

if [ -z "$JAVA_HOME" ]; then
  JAVA_HOME="$(/usr/libexec/java_home -v 21+ 2>/dev/null || true)"
fi
JAVAC="${JAVA_HOME:+$JAVA_HOME/bin/}javac"
JAVA="${JAVA_HOME:+$JAVA_HOME/bin/}java"

CLASSES="${SCRIPTORIUM_CLASSES:-build/classes}"
STAMP="$CLASSES/.built"
ADDONS_DIR="${SCRIPTORIUM_ADDONS:-user-additional-features}"   # (the checks use a folder of their own)
sources() {
  find src/main/java -name '*.java'
  local d
  for d in "$ADDONS_DIR"/*/; do
    [ -f "$d/addon.json" ] && [ -d "$d/server" ] && find "${d%/}/server" -name '*.java'
  done
  return 0
}
LIST="$(sources | sort)"
if [ ! -f "$STAMP" ] || [ "$LIST" != "$(cat "$CLASSES/.sources" 2>/dev/null)" ] \
   || [ -n "$(find src -name '*.java' -newer "$STAMP" 2>/dev/null)" ] \
   || { [ -d "$ADDONS_DIR" ] && [ -n "$(find "$ADDONS_DIR" -path '*/server/*.java' -newer "$STAMP" 2>/dev/null)" ]; }; then
  echo "Building Scriptorium…"
  NEW="$CLASSES.new-$$"
  OLD="$CLASSES.old-$$"
  trap 'rm -rf "$NEW"' EXIT
  rm -rf "$NEW"
  mkdir -p "$NEW"
  printf '%s\n' "$LIST" | tr '\n' '\0' | xargs -0 "$JAVAC" --release 21 -Xlint:all -Werror -encoding UTF-8 -d "$NEW"
  printf '%s' "$LIST" > "$NEW/.sources"
  touch "$NEW/.built"
  if [ -d "$CLASSES" ]; then mv "$CLASSES" "$OLD"; fi
  mv "$NEW" "$CLASSES"
  rm -rf "$OLD"
  trap - EXIT
fi
[ "$1" = "--build-only" ] && exit 0

# Memory: it starts small and may grow to 768 MB, enough for the largest request it takes (30 MB of story, held several times while it is
# read and written); review 2026-12-09 #6 (192 MB ran out at about 20 MB). SCRIPTORIUM_HEAP sets another ceiling (the checks use a small one).
exec "$JAVA" -Xms16m -Xmx"${SCRIPTORIUM_HEAP:-768m}" -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xss512k \
  -Dscriptorium.home="$PWD" -cp "$CLASSES" scriptorium.Main "$@"
