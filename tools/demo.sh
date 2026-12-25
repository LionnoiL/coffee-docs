#!/usr/bin/env bash
# Демо-екземпляр програми для скріншотів: власні контейнери й база, порт 8013.
#   tools/demo.sh        — зібрати образ із ../coffee, почати з чистої бази, засіяти вигадані дані
#   tools/demo.sh down   — прибрати все
#   DEMO_N=1…9           — окремий екземпляр (порт 813N), щоб знімати етапи паралельно
# Стенд клієнта (coffee-demo) не зачіпає. ПРРО, термінал і принтер — лише заглушки:
# адреси Device Manager порожні, тож справжнє обладнання недосяжне.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="${COFFEE_DIR:-$HERE/../../coffee}"
N="${DEMO_N:-}"; PORT="${N:+813$N}"; PORT="${PORT:-8013}"
NET="coffee-docs$N"; DB="coffee-docs$N-db"; WEB="coffee-docs$N-app"; IMG=coffee-docs-app
down() { docker rm -fv "$WEB" "$DB" >/dev/null 2>&1 || true; docker network rm "$NET" >/dev/null 2>&1 || true; }
down
[ "${1:-}" = down ] && exit 0
[ -n "${NO_BUILD:-}" ] || docker build -q -t "$IMG" -f "$APP/deploy/demo/Dockerfile" "$APP" >/dev/null
docker network create "$NET" >/dev/null
docker run -d --name "$DB" --network "$NET" -e POSTGRES_USER=coffee -e POSTGRES_PASSWORD=docs \
  -e POSTGRES_DB=coffee -e TZ=Europe/Kyiv postgres:17-alpine >/dev/null
until docker exec "$DB" pg_isready -qU coffee -h 127.0.0.1; do sleep 1; done
# Разова ліцензія лише для цього екземпляра.
mapfile -t LIC < <(docker run --rm -e SECRET_KEY="$(openssl rand -hex 32)" "$IMG" sh -c \
  'python -m app.license_tool keygen /tmp/k && python -m app.license_tool issue /tmp/k Docs docs "$(date -d "+1 year" +%F)"')
docker run -d --name "$WEB" --network "$NET" -p "127.0.0.1:$PORT:8000" \
  -e DATABASE_URL="postgresql+psycopg://coffee:docs@$DB:5432/coffee" -e SECRET_KEY="$(openssl rand -hex 32)" \
  -e DEBUG=false -e TZ=Europe/Kyiv -e LOCATION_ID=1 -e CORS_ORIGINS= -e ADMIN_PASSWORD=demo-docs \
  -e LOCATION_NAME="Кав'ярня «Ранок»" -e LICENSE_PUBLIC_KEY="${LIC[0]}" -e LICENSE_KEY="${LIC[1]}" \
  -e VCHASNO_BASE_URL= -e DEVICE_MANAGER_URL= -e PYTHONPATH=/app \
  -v "$HERE/stub_prro.py:/stub/run.py:ro" "$IMG" \
  sh -c 'python -m app.server migrate && python -m app.server seed-clean && exec python /stub/run.py' >/dev/null
for _ in $(seq 60); do curl -sf "http://localhost:$PORT/api/health" >/dev/null && break; sleep 1; done
python3 "$HERE/demo_data.py" "$PORT"
[ -z "${HISTORY:-}" ] || python3 "$HERE/history.py" "$PORT" | docker exec -i "$DB" psql -qU coffee -v ON_ERROR_STOP=1 >/dev/null
echo "Готово: http://localhost:$PORT — admin / demo-docs"
