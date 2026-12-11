#!/bin/sh -eu
REPO_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd) && cd "$REPO_ROOT"

# Build (when needed or when --build is passed) and serve EVERY site in this
# repository simultaneously on localhost:
#
#   http://localhost:4170/  Portal (all sites & quick links)
#   http://localhost:4171/  plgg         (packages/guide/dist)
#   http://localhost:4172/  plggpress    (packages/plggpress/dist-site)
#   http://localhost:4173/  plggstrap    (packages/plggstrap-example/dist-site)
#   http://localhost:4174/  plgg-flow    (packages/plgg-flow-example/dist)
#   http://localhost:4175/  plggstrap SPA catalog & standalone demos
#
# Options:
#   --build         Force a full rebuild of all sites before serving
#   --no-build      Never build, even if a site's output directory is missing
#   --detach, -d    Start in the background (PID written to .preview-sites.pid)
#   --stop          Stop a detached preview server
#   Any remaining flags (--base-port, --host, --site, --port, --no-rewrite)
#   are forwarded to scripts/previewSites.ts.

PID_FILE="$REPO_ROOT/.preview-sites.pid"
LOG_FILE="$REPO_ROOT/.preview-sites.log"
FORCE_BUILD=0
SKIP_BUILD=0
DETACH=0
STOP=0
FORWARD_ARGS=""

for arg in "$@"; do
  case "$arg" in
    --build) FORCE_BUILD=1 ;;
    --no-build) SKIP_BUILD=1 ;;
    --detach|-d) DETACH=1 ;;
    --stop) STOP=1 ;;
    *) FORWARD_ARGS="$FORWARD_ARGS $arg" ;;
  esac
done

if [ "$STOP" -eq 1 ]; then
  if [ -f "$PID_FILE" ]; then
    OLD_PID=$(cat "$PID_FILE")
    if kill -0 "$OLD_PID" 2>/dev/null; then
      kill "$OLD_PID"
      echo "Stopped preview server (PID $OLD_PID)"
    fi
    rm -f "$PID_FILE"
  else
    echo "No detached preview server PID file found ($PID_FILE)"
  fi
  exit 0
fi

NEED_BUILD="$FORCE_BUILD"
if [ "$SKIP_BUILD" -eq 0 ] && [ "$NEED_BUILD" -eq 0 ]; then
  for dir in \
    packages/guide/dist \
    packages/plggpress/dist-site \
    packages/plggstrap-example/dist-site \
    packages/plggstrap-example/dist \
    packages/plgg-flow-example/dist
  do
    if [ ! -f "$REPO_ROOT/$dir/index.html" ]; then
      NEED_BUILD=1
      break
    fi
  done
fi

if [ "$NEED_BUILD" -eq 1 ]; then
  sh "$REPO_ROOT/scripts/build-sites.sh"
fi

if [ "$DETACH" -eq 1 ]; then
  if [ -f "$PID_FILE" ]; then
    OLD_PID=$(cat "$PID_FILE")
    if kill -0 "$OLD_PID" 2>/dev/null; then
      kill "$OLD_PID" || true
      sleep 1
    fi
    rm -f "$PID_FILE"
  fi
  NEW_PID=$(node -e '
    const fs = require("node:fs");
    const { spawn } = require("node:child_process");
    const out = fs.openSync(process.argv[1], "w");
    const child = spawn(
      process.execPath,
      [process.argv[2], ...process.argv.slice(3)],
      { detached: true, stdio: ["ignore", out, out] }
    );
    child.unref();
    process.stdout.write(String(child.pid));
  ' "$LOG_FILE" "$REPO_ROOT/scripts/previewSites.ts" $FORWARD_ARGS)
  echo "$NEW_PID" >"$PID_FILE"
  sleep 1
  if ! kill -0 "$NEW_PID" 2>/dev/null; then
    cat "$LOG_FILE" >&2
    rm -f "$PID_FILE"
    exit 1
  fi
  cat "$LOG_FILE"
  echo "Running detached (PID $NEW_PID, log: .preview-sites.log). Stop with: ./scripts/preview-sites.sh --stop"
  exit 0
fi

# shellcheck disable=SC2086
exec node "$REPO_ROOT/scripts/previewSites.ts" $FORWARD_ARGS
