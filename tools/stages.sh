#!/usr/bin/env bash
# Перезняти всі скріншоти: кожен етап — на власному чистому екземплярі, паралельно.
#   PLAYWRIGHT=/шлях/playwright-core CHROMIUM=/usr/bin/google-chrome tools/stages.sh [етап…]
set -uo pipefail
cd "$(dirname "$0")/.."; mkdir -p .demo
[ $# -gt 0 ] || set -- 1 2 3 4 5 6 7 8
[ -n "${NO_BUILD:-}" ] || docker build -q -t coffee-docs-app -f "${COFFEE_DIR:-../coffee}/deploy/demo/Dockerfile" "${COFFEE_DIR:-../coffee}" >/dev/null || exit 1
export NO_BUILD=1
declare -A pid
for k in "$@"; do
  (trap 'DEMO_N=$k tools/demo.sh down' EXIT
   { [ "$k" -lt 4 ] || export HISTORY=1; } && DEMO_N=$k tools/demo.sh && DEMO_PORT=813$k node tools/shots.js "$k") >".demo/stage$k.log" 2>&1 &
  pid[$k]=$!
done
bad=0
for k in "$@"; do wait "${pid[$k]}" && echo "етап $k — готово" || { echo "етап $k — є збої, див. .demo/stage$k.log"; bad=1; }; done
exit $bad
