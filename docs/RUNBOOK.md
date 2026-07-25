# Runbook: deploying your own engine

This walks through hosting the engine on a free-tier cloud VM (Oracle
Cloud's "Always Free" ARM shape is used below since it's genuinely free
forever; swap in any always-on box you already have and skip straight to
step 4).

## 1. Create the VM

1. Sign up for Oracle Cloud's Always Free tier (requires phone + card
   verification even though the tier itself is free).
2. Launch an instance: shape `VM.Standard.A1.Flex` (2 OCPU / 12 GB RAM is
   plenty), Ubuntu 22.04 image, with an SSH key pair.
   - If you hit **"Out of host capacity"**, that's a known, common Oracle
     quirk for the free ARM shape — retry across availability domains, or
     try again later. It's not a sign something's broken.
3. Reserve the instance's public IP (free) so it doesn't change on reboot.

## 2. Open the firewall — at both layers

Oracle (and most cloud providers) filter traffic twice, and missing either
layer looks identical from the outside ("connection times out"):

1. **Cloud-level**: in the VM's Security List / Network Security Group,
   allow ingress on 22 (SSH), 80 (HTTP, for cert issuance), and 443 (HTTPS).
2. **Instance-level**: Oracle's Ubuntu image ships with `iptables` rules
   that block inbound traffic by default even after step 1. Either add
   explicit `ACCEPT` rules for 80/443, or install and configure `ufw`
   (`sudo ufw allow 22,80,443/tcp && sudo ufw enable`).

## 3. Point a domain at it

Free option: sign up for [DuckDNS](https://www.duckdns.org), create a
hostname (e.g. `myvibeapp.duckdns.org`), and point it at the VM's reserved
public IP.

(Alternative: if you have or are willing to buy a domain on Cloudflare, a
Cloudflare Tunnel sidesteps the port-opening step above entirely and
handles HTTPS automatically — a reasonable swap for step 2 and the Caddy
setup below, at the cost of ~$10/yr for the domain.)

## 4. Provision the host

SSH in and run the setup script:

```bash
curl -fsSL https://raw.githubusercontent.com/caelub787/claudeai-liveapppreview/claude/ai-live-preview-app-na5q4f/deploy/setup.sh | bash
```

(Or clone the repo and run `deploy/setup.sh` directly if you'd rather read
it first — recommended, since it installs system packages via `sudo`.)

This installs Node.js, git, Caddy, and the `claude` CLI, clones this repo to
`/opt/vibe-engine`, and builds both `engine/` and `web/`.

## 5. Log in to your Claude subscription

```bash
su - vibeengine
claude login
```

This opens a URL + code flow — approve it from any browser signed into the
Claude.ai account whose Pro/Max subscription you want to use. Confirm
`~/.claude/` now has credentials.

**Double-check `ANTHROPIC_API_KEY` is not set** anywhere for this user
(`echo $ANTHROPIC_API_KEY` should print nothing, and it shouldn't appear in
`~/.bashrc`, `~/.profile`, or `engine/.env`). If it's set, Claude Code will
silently bill your API account instead of your subscription.

## 6. Configure the engine

```bash
cd /opt/vibe-engine
cp deploy/.env.example engine/.env
openssl rand -hex 32   # paste the output as ENGINE_TOKEN in engine/.env
$EDITOR engine/.env
```

Save the `ENGINE_TOKEN` value somewhere — you'll paste it into the PWA once.

## 7. Start the engine as a service

```bash
exit   # back to your sudo-capable user
sudo cp /opt/vibe-engine/deploy/systemd/engine.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now engine
sudo systemctl status engine   # should be active (running)
```

## 8. Put Caddy in front of it

```bash
sudo $EDITOR /opt/vibe-engine/deploy/caddy/Caddyfile   # set your real domain
sudo cp /opt/vibe-engine/deploy/caddy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl enable --now caddy
```

Caddy will automatically request and renew an HTTPS certificate for your
domain on first request.

## 9. Connect the PWA

1. Open `https://<your-domain>` on your phone or laptop.
2. Enter the `ENGINE_TOKEN` from step 6.
3. Install it: on Android/desktop Chrome, use the install icon in the
   address bar; on iOS Safari, use Share → "Add to Home Screen".

## 10. Smoke test

1. Create a project (try the React/Vite template).
2. Send a chat message like "add a counter button" and watch the preview
   pane update live.
3. Open the Publish dialog and try a zip export, then (optionally) a real
   Cloudflare Pages or GitHub Pages deploy.

## Updating later

```bash
cd /opt/vibe-engine
sudo -u vibeengine git pull
sudo -u vibeengine npm install --workspace=engine && sudo -u vibeengine npm run build:engine
sudo -u vibeengine npm install --workspace=web && sudo -u vibeengine npm run build:web
sudo systemctl restart engine
```
