# Architecture

Two pieces, one HTTPS origin.

```
                         ┌─────────────────────────────┐
  Phone / laptop  ─────► │  Caddy (TLS termination)     │
  (installed PWA)        │  reverse_proxy → :8787       │
                         └───────────────┬───────────────┘
                                          │
                         ┌────────────────▼────────────────┐
                         │  engine (Node/TS, port 8787)     │
                         │                                  │
                         │  /api/*      REST (projects,     │
                         │              publish, auth)      │
                         │  /ws/chat    chat WebSocket       │
                         │  /preview/:id/*  per-project      │
                         │              dev-server proxy     │
                         │  /*          built PWA (web/dist) │
                         │                                  │
                         │  spawns `claude -p ... --output- │
                         │  format stream-json` per project, │
                         │  authenticated via `claude login` │
                         │  (subscription OAuth, NOT an API  │
                         │  key)                             │
                         └──────────────────────────────────┘
```

## Why one origin

The preview iframe, the chat API, and the PWA shell are all served from the
same HTTPS origin (`/preview/*`, `/api/*`, `/ws/*`, and everything else,
respectively). This isn't just tidiness — it's what avoids CORS and
mixed-content problems entirely: the PWA never has to load an `http://`
iframe from an `https://` page. `engine/src/proxy/previewProxy.ts` reverse
proxies each project's dev server under `/preview/<projectId>/`; each
scaffolded Vite project has its `base` and `server.hmr` config pre-set to
match (see `engine/src/projects/templates.ts`) so the dev server's own
asset/HMR paths work correctly when accessed through that prefix instead of
from the origin root.

## Never set `ANTHROPIC_API_KEY`

The entire premise of self-hosting is billing Claude usage against your
Pro/Max subscription instead of pay-per-token API billing. `claude login`
authenticates the CLI via OAuth and stores credentials under `~/.claude` for
whichever OS user runs it. If `ANTHROPIC_API_KEY` is present anywhere in the
engine process's environment, the CLI silently prefers it over the OAuth
session. `engine/src/config.ts` throws on startup if it's set, and
`deploy/systemd/engine.service` explicitly unsets it as a second layer.

## Auth model

Single shared secret (`ENGINE_TOKEN`), appropriate for a solo-user hobby
service, not multi-tenant auth:

- `/api/*` and `/ws/*` require `Authorization: Bearer <ENGINE_TOKEN>`.
- The PWA exchanges that token once for a short-lived, engine-signed session
  cookie (`POST /api/auth/session`) so the preview iframe's same-origin
  requests — which can't carry a custom header — are authenticated via the
  cookie instead (`engine/src/auth/index.ts`).

## Headless Claude Code and `--permission-mode bypassPermissions`

There's no terminal attached to approve tool calls interactively, so
`engine/src/agent/claudeSession.ts` runs Claude Code with
`--permission-mode bypassPermissions`. That's full, unattended tool/shell
access on a host that's reachable from the internet — a real tradeoff, not
an oversight. It's mitigated by running the engine as a dedicated non-root
user and keeping the host firewalled to only 22/80/443, but there is no way
to fully eliminate the risk short of not running unattended at all. Don't
put any secrets on this host beyond `ENGINE_TOKEN` and your `claude`
credentials.

## Project / workspace model

Each project is a directory under `DATA_DIR/projects/<uuid>/`, its own git
repo, tracked in SQLite (`engine/src/db/index.ts`) with a `template`, a
`dev_command`/`build_command`/`build_output_dir` triple, and (once started)
an allocated port. The `dev_command`/`build_command` abstraction is
deliberately generic — a future native-app template (e.g. via Expo) would
just need different commands and a different preview transport, without a
schema change. Only web templates (`vanilla`, `vite-react`) ship today.

`engine/src/devserver/processManager.ts` spawns and tracks each project's
dev server, reaping ones idle longer than `DEVSERVER_IDLE_TIMEOUT_MS` so a
small free-tier VM doesn't accumulate standing processes forever.

## Publish

Three targets, chosen per project from the PWA's publish dialog
(`web/src/components/PublishDialog.tsx`):

- **Zip export** (`engine/src/publish/zipExport.ts`) — no external service.
- **Push to a GitHub repo you own** (`publish/githubExport.ts`) — a PAT you
  paste in per-request, embedded in the git remote URL only for the push.
- **Cloudflare Pages** (`publish/cloudflarePages.ts`) and **GitHub Pages**
  (`publish/githubPages.ts`) — both shell out to the respective official
  tooling (`wrangler`, `gh-pages`) via `npx` rather than re-implementing
  either service's upload protocol by hand.

None of these third-party tokens are persisted server-side; they're passed
per-request from the browser to shrink what's at risk if the host is ever
compromised.

## Known limitations (v1)

- Web-app preview only — no native mobile/desktop build pipeline yet.
- Single user, single engine token — not designed for multiple people
  sharing one engine.
- Claude Pro/Max usage limits apply identically under this headless/SDK use
  as they do to interactive chat use; a single chat turn can issue many
  tool calls and may hit rate limits faster than casual use would suggest.
