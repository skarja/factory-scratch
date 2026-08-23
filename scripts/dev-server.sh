#!/usr/bin/env bash
#
# dev-server.sh — start/stop linkbin in the background for manual/browser QA.
#
#   ./scripts/dev-server.sh start
#   ./scripts/dev-server.sh stop

set -euo pipefail

cd "$(dirname "$0")/.."

PORT="${PORT:-4301}"
# Out of the repo, not merely gitignored: a crashed or killed server never
# removes this, and a stray file in the tree is what the builder reads as
# uncommitted work. .factory/ is also declared untouchable in config.yml.
PIDFILE="${TMPDIR:-/tmp}/linkbin-dev-server.pid"

case "${1:-}" in
  start)
    PORT="$PORT" node src/server.js >/dev/null 2>&1 &
    echo $! > "$PIDFILE"
    ;;
  stop)
    if [ -f "$PIDFILE" ]; then
      kill "$(cat "$PIDFILE")" 2>/dev/null || true
      rm -f "$PIDFILE"
    fi
    ;;
  *)
    echo "usage: $0 {start|stop}" >&2
    exit 1
    ;;
esac
