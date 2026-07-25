#!/usr/bin/env bash
# Provisioning script for the engine host (e.g. an Oracle Cloud "Always Free"
# ARM VM running Ubuntu 22.04). Run as a sudo-capable user over SSH.
#
# What this does NOT do: open cloud-level firewall ports (do that in your
# cloud provider's console — see docs/RUNBOOK.md), or run `claude login`
# (must be done interactively after this script finishes).
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/caelub787/claudeai-liveapppreview.git}"
INSTALL_DIR="${INSTALL_DIR:-/opt/vibe-engine}"
SERVICE_USER="${SERVICE_USER:-vibeengine}"

echo "==> Installing Node.js LTS, git, and Caddy"
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs git

sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update
sudo apt-get install -y caddy

echo "==> Installing the Claude Code CLI globally"
sudo npm install -g @anthropic-ai/claude-code

echo "==> Creating service user ${SERVICE_USER}"
id -u "${SERVICE_USER}" &>/dev/null || sudo useradd -m -s /bin/bash "${SERVICE_USER}"

echo "==> Cloning ${REPO_URL} into ${INSTALL_DIR}"
sudo mkdir -p "${INSTALL_DIR}"
sudo chown "${SERVICE_USER}:${SERVICE_USER}" "${INSTALL_DIR}"
sudo -u "${SERVICE_USER}" git clone "${REPO_URL}" "${INSTALL_DIR}" 2>/dev/null || \
  (cd "${INSTALL_DIR}" && sudo -u "${SERVICE_USER}" git pull)

echo "==> Installing dependencies and building the engine"
cd "${INSTALL_DIR}"
sudo -u "${SERVICE_USER}" npm install --workspace=engine
sudo -u "${SERVICE_USER}" npm run build:engine

echo "==> Building the web app"
sudo -u "${SERVICE_USER}" npm install --workspace=web
sudo -u "${SERVICE_USER}" npm run build:web

if [ ! -f "${INSTALL_DIR}/engine/.env" ]; then
  echo "==> Seeding engine/.env from deploy/.env.example (edit it before starting the service!)"
  sudo -u "${SERVICE_USER}" cp "${INSTALL_DIR}/deploy/.env.example" "${INSTALL_DIR}/engine/.env"
fi

echo ""
echo "Next steps (manual):"
echo "  1. su - ${SERVICE_USER}"
echo "  2. claude login          # interactive OAuth against your Pro/Max account"
echo "  3. edit ${INSTALL_DIR}/engine/.env — set ENGINE_TOKEN (openssl rand -hex 32) and DATA_DIR"
echo "  4. sudo cp ${INSTALL_DIR}/deploy/systemd/engine.service /etc/systemd/system/"
echo "  5. sudo systemctl daemon-reload && sudo systemctl enable --now engine"
echo "  6. Configure ${INSTALL_DIR}/deploy/caddy/Caddyfile with your domain, then:"
echo "     sudo cp ${INSTALL_DIR}/deploy/caddy/Caddyfile /etc/caddy/Caddyfile"
echo "     sudo systemctl enable --now caddy"
