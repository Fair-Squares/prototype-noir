#!/usr/bin/env bash
# Fair Squares: one command to run the prototype.
#
#   ./scripts/dev.sh demo    the guided demo on simulated data (needs Node 24 only)
#   ./scripts/dev.sh up      the full local stack: network, contracts, app, seed data
#   ./scripts/dev.sh e2e     the private-flow end-to-end tests, against a running stack
#   ./scripts/dev.sh down    stop the stack and delete its data
#
# `up` installs the toolchain pinned in .aztec-version when it is missing or a
# different version. It is safe to repeat: unchanged contracts are not recompiled,
# and the network always starts empty.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="$(tr -d '[:space:]' < .aztec-version)"
APP_URL="http://localhost:${FRONTEND_PORT:-3000}"
export PATH="$HOME/.aztec/current/bin:$PATH"

say() { printf '\n[dev] %s\n' "$*"; }
die() { printf '\n[dev] %s\n' "$*" >&2; exit 1; }

require_node() { # require_node <minimum>
  command -v node >/dev/null || die "Node.js $1 or later is required: https://nodejs.org"
  node -e '
    const [need, have] = [process.argv[1], process.versions.node].map((v) => v.split(".").map(Number));
    const [a, b] = [have[0] - need[0], (have[1] ?? 0) - (need[1] ?? 0)];
    process.exit(a > 0 || (a === 0 && b >= 0) ? 0 : 1);
  ' "$1" || die "Node.js $1 or later is required, but this is $(node --version): https://nodejs.org"
}

require_docker() {
  command -v docker >/dev/null || die "Docker is required: https://docs.docker.com/get-docker/"
  docker compose version >/dev/null 2>&1 || die "Docker Compose v2 is required: https://docs.docker.com/compose/install/"
  docker info >/dev/null 2>&1 || die "Docker is installed but not running. Start it and try again."
}

ensure_toolchain() {
  if command -v aztec >/dev/null && [ "$(aztec --version | tail -1 | tr -d '[:space:]')" = "$VERSION" ]; then
    return
  fi
  say "Installing the $VERSION toolchain into ~/.aztec (once per version)..."
  ./scripts/ci/install-aztec.sh
}

case "${1:-}" in
  demo)
    require_node 24
    cd frontend
    npm ci
    say "Building. The demo will be at $APP_URL/demo"
    PORT="${FRONTEND_PORT:-3000}" npm run demo
    ;;
  up)
    require_node 24.12
    require_docker
    ensure_toolchain
    say "Compiling the contracts..."
    ./scripts/compile-contracts.sh
    say "Starting the network, deploying the contracts and building the app (a few minutes)..."
    # Anonymous volumes hold node_modules; renewing them picks up dependency updates.
    docker compose --profile aztec up -d --build --force-recreate --renew-anon-volumes
    say "Seeding demo data..."
    docker compose --profile aztec wait fsft-seed >/dev/null \
      || die "Seeding failed. See: docker compose --profile aztec logs fsft-seed"
    say "Ready: $APP_URL    Stop with: ./scripts/dev.sh down"
    ;;
  e2e)
    require_node 24
    [ -f frontend/.env.local ] || die "No running stack found. Start it with: ./scripts/dev.sh up"
    set -a
    # shellcheck disable=SC1091
    . ./frontend/.env.local
    set +a
    export AZTEC_NODE_URL=http://localhost:8080
    cd scripts
    npm ci
    npm run e2e:all
    ;;
  down)
    require_docker
    docker compose --profile aztec down --volumes
    ;;
  *)
    sed -n '4,7s/^#//p' "$0"
    exit 1
    ;;
esac
