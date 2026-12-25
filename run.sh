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
ADDONS_DIR="${SCRIPTORIUM_ADDONS:-user-additional-features}"   # (the checks use a folder of their own)
addon_dirs() {
  local d
  for d in "$ADDONS_DIR"/*/; do
    [ -f "$d/addon.json" ] && [ -d "$d/server" ] && printf '%s\n' "${d%/}"
  done
  return 0
}
sources() {
  find src/main/java -name '*.java'
  local d
  addon_dirs | while IFS= read -r d; do find "$d/server" -name '*.java'; done
  return 0
}
# What was built is known by the content of every source (review 2026-12-09 #30: file times missed a file saved during a build, or an
# add-on replaced by an older-dated copy): any source added, removed or changed means a new build.
SHA="shasum -a 256"
command -v shasum >/dev/null 2>&1 || SHA="sha256sum"   # (shasum is a Perl program: some Linuxes, and Git's bash on Windows, have only sha256sum)
STATE="$(sources | sort | tr '\n' '\0' | xargs -0 $SHA)"   # (one shasum for all of them: one per file took a second at every start)
if [ "$STATE" != "$(cat "$CLASSES/.sources" 2>/dev/null)" ]; then
  echo "Building Scriptorium…"
  NEW="$CLASSES.new-$$"
  OLD="$CLASSES.old-$$"
  trap 'rm -rf "$NEW"' EXIT
  rm -rf "$NEW"
  mkdir -p "$NEW"
  find src/main/java -name '*.java' -print0 | xargs -0 "$JAVAC" --release 21 -Xlint:all -Werror -encoding UTF-8 -d "$NEW"
  # each add-on's Java on its own, after the app's: one that doesn't build is left out (the app says so when it starts), never the whole build
  # (review 2026-12-09 #18)
  addon_dirs | while IFS= read -r d; do
    if ! find "$d/server" -name '*.java' -print0 | xargs -0 "$JAVAC" --release 21 -Xlint:all -Werror -encoding UTF-8 -cp "$NEW" -d "$NEW" > "$NEW/.addon-errors" 2>&1; then
      echo "add-on $(basename "$d"): its Java did not build, so it is left out:"
      head -5 "$NEW/.addon-errors" | sed 's/^/    /'
    fi
  done
  rm -f "$NEW/.addon-errors"
  printf '%s' "$STATE" > "$NEW/.sources"
  if [ -d "$CLASSES" ]; then mv "$CLASSES" "$OLD"; fi
  mv "$NEW" "$CLASSES"
  rm -rf "$OLD"
  trap - EXIT
fi
[ "$1" = "--build-only" ] && exit 0

# Memory: it starts small and may grow to 768 MB, enough for the largest request it takes (30 MB of story, held several times while it is
# read and written); review 2026-12-09 #6 (192 MB ran out at about 20 MB). SCRIPTORIUM_HEAP sets another ceiling (the checks use a small one).
# SCRIPTORIUM_CLASS_LOG (the test maps' tracing, src/test/checks/make_map.py): the classes loaded are logged to that file.
exec "$JAVA" -Xms16m -Xmx"${SCRIPTORIUM_HEAP:-768m}" -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xss512k \
  ${SCRIPTORIUM_CLASS_LOG:+"-Xlog:class+load=info:file=$SCRIPTORIUM_CLASS_LOG"} \
  -Dscriptorium.home="$PWD" -cp "$CLASSES" scriptorium.Main "$@"
