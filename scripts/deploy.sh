
#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "$0")/.."

COMPOSE=(
  sudo docker compose
  -f compose.yaml
  -f compose.ghcr.yaml
)

echo "Validating Compose configuration..."
"${COMPOSE[@]}" config --quiet

echo "Pulling latest GHCR images..."
"${COMPOSE[@]}" pull app frontend

echo "Deploying containers..."
"${COMPOSE[@]}" up -d --no-build --force-recreate app frontend

echo "Checking application health and security..."

for attempt in {1..30}; do

    health=$(curl -s --max-time 5 -o /dev/null \
        -w '%{http_code}' \
        http://127.0.0.1:3000/actuator/health || true)

    security=$(curl -s --max-time 5 -o /dev/null \
        -w '%{http_code}' \
        http://127.0.0.1:3000/api/expenses || true)

    echo "Attempt $attempt: Health=$health Security=$security"

    if [[ "$health" == "200" && "$security" == "401" ]]; then
        echo "Deployment successful!"
        "${COMPOSE[@]}" ps
        exit 0
    fi

    sleep 2
done

echo "Deployment verification failed!"
"${COMPOSE[@]}" ps
"${COMPOSE[@]}" logs --tail=50 app
exit 1
