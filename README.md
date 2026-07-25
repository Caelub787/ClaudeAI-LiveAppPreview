# ClaudeAI Live App Preview

A self-hosted "vibe coding" tool: chat with Claude to build a web app, watch it
live-reload in a preview pane, and publish it — all powered by your existing
Claude Pro/Max subscription (via `claude login`), with no separate pay-per-token
API billing.

It has two parts:

- **`engine/`** — a small Node.js service you run yourself (a spare PC or a
  free-tier cloud VM), logged into your Claude subscription. It drives Claude
  Code per chat message, runs each project's dev server, and reverse-proxies
  everything under one HTTPS origin.
- **`web/`** — an installable PWA (works on desktop, Android, and iOS via
  "Add to Home Screen") that talks to your engine: project list, chat with a
  live activity timeline, a preview pane, and a publish dialog (export to zip,
  push to GitHub, or deploy to a free static host).

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for how it fits together and
[`docs/RUNBOOK.md`](docs/RUNBOOK.md) for how to deploy your own engine and
connect the app to it.

## Local development

```bash
npm install
cp deploy/.env.example engine/.env   # edit as needed
npm run dev:engine   # engine on http://localhost:8787
npm run dev:web      # web app on http://localhost:5173, proxied to the engine
```

`engine` requires the `claude` CLI to be installed and logged in
(`claude login`) with the account whose subscription you want to use. Never
set `ANTHROPIC_API_KEY` in the engine's environment — see
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for why.
