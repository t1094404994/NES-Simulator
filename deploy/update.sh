#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

usage() {
  cat <<'EOF'
Usage: deploy/update.sh SERVICE [SERVICE ...]

Update only the selected production services.

Services:
  web       Web application
  server    Node API server
  admin     Admin application
  nginx     Reverse proxy
  all       All production services

Examples:
  deploy/update.sh web
  deploy/update.sh server
  deploy/update.sh web server
EOF
}

if [[ $# -eq 0 || $1 == "-h" || $1 == "--help" ]]; then
  usage
  exit 0
fi

services=()
for service in "$@"; do
  case "$service" in
    web|server|admin|nginx)
      services+=("$service")
      ;;
    all)
      services=(web server admin nginx)
      ;;
    *)
      echo "Unknown service: $service" >&2
      echo >&2
      usage >&2
      exit 1
      ;;
  esac
done

git pull --ff-only

# This host has no buildx. The classic builder is the one that actually runs.
export COMPOSE_BAKE=false

compose=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)
"${compose[@]}" build "${services[@]}"
"${compose[@]}" up -d --no-deps --force-recreate "${services[@]}"
"${compose[@]}" ps "${services[@]}"
