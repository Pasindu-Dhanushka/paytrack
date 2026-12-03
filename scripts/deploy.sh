
#!/usr/bin/env bash

set -euo pipefail

cd "$(dirname "$0")/.."

BACKEND_REPO="ghcr.io/pasindu-dhanushka/paytrack-backend"
FRONTEND_REPO="ghcr.io/pasindu-dhanushka/paytrack-frontend"

TAG="latest"
SIMULATE_FAILURE=false

if [[ "${1:-}" == "--simulate-failure" ]]; then
    SIMULATE_FAILURE=true
elif [[ $# -eq 1 && "$1" =~ ^sha-[0-9a-f]{40}$ ]]; then
    TAG="$1"
elif [[ $# -ne 0 ]]; then
    echo "Usage: $0 [sha-COMMIT_SHA | --simulate-failure]"
    exit 1
fi

BACKEND_IMAGE="$BACKEND_REPO:$TAG"
FRONTEND_IMAGE="$FRONTEND_REPO:$TAG"

compose() {
    sudo env \
        PAYTRACK_BACKEND_IMAGE="$BACKEND_IMAGE" \
        PAYTRACK_FRONTEND_IMAGE="$FRONTEND_IMAGE" \
        docker compose \
        -f compose.yaml \
        -f compose.ghcr.yaml "$@"
}

check_health() {
    local health security

    health=$(curl -s --max-time 5 -o /dev/null \
        -w '%{http_code}' \
        http://127.0.0.1:3000/actuator/health) || health=000

    security=$(curl -s --max-time 5 -o /dev/null \
        -w '%{http_code}' \
        http://127.0.0.1:3000/api/expenses) || security=000

    echo "Health=$health Security=$security"

    [[ "$health" == "200" && "$security" == "401" ]]
}

wait_for_health() {
    for attempt in {1..30}; do
        echo "Attempt $attempt"

        if check_health; then
            return 0
        fi

        sleep 2
    done

    return 1
}

recreate_containers() {
    compose up -d --no-build --pull never \
        --no-deps --force-recreate app &&

    compose up -d --no-build --pull never \
        --no-deps --force-recreate frontend
}

sudo -v

echo "Validating Compose configuration..."
compose config --quiet

echo "Checking current deployment..."

if ! check_health; then
    echo "Current deployment is unhealthy."
    echo "Restore a healthy deployment before upgrading."
    exit 1
fi

echo "Saving current image versions..."

APP_CONTAINER=$(compose ps -q app)
FRONTEND_CONTAINER=$(compose ps -q frontend)

OLD_BACKEND=$(sudo docker inspect \
    --format '{{.Image}}' "$APP_CONTAINER")

OLD_FRONTEND=$(sudo docker inspect \
    --format '{{.Image}}' "$FRONTEND_CONTAINER")

sudo docker tag "$OLD_BACKEND" paytrack-backend:rollback
sudo docker tag "$OLD_FRONTEND" paytrack-frontend:rollback

echo "Previous images saved successfully."

echo "Pulling new images..."
compose pull app frontend

echo "Deploying new version..."

if recreate_containers && wait_for_health; then
    if [[ "$SIMULATE_FAILURE" == "false" ]]; then
        echo "Deployment successful!"
        compose ps
        exit 0
    fi

    echo "Simulating deployment failure..."
fi

echo "Deployment failed. Starting rollback..."

compose logs --tail=30 app frontend || true

BACKEND_IMAGE="paytrack-backend:rollback"
FRONTEND_IMAGE="paytrack-frontend:rollback"

if recreate_containers && wait_for_health; then
    echo "Rollback successful!"
    echo "Previous application version restored."
    compose ps
    exit 1
fi

echo "CRITICAL: Rollback failed!"
compose ps || true
compose logs --tail=50 app frontend || true

exit 2
