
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

echo "Checking API authentication..."

for attempt in {1..30}; do
    status=$(curl -s -o /dev/null -w '%{http_code}' \
        http://127.0.0.1:3000/api/expenses || true)

    if [[ "$status" == "401" ]]; then
        echo "Deployment smoke test passed!"
        "${COMPOSE[@]}" ps
        exit 0
    fi

    sleep 2
done

echo "Deployment check failed: API did not return 401."
"${COMPOSE[@]}" ps
exit 1
