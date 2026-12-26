# SpaceCraft

**SpaceCraft** is a full-stack virtual interior design studio for planning rooms in 2D,
arranging furniture and architectural openings, previewing the result in 3D, and saving
designs to a personal library. It combines a single-room 2D/3D editor with a multi-room
floor planner, real-time collaboration, version history and restore, and a private custom
3D model library. It is a React + Vite frontend backed by an Express + MongoDB API.

**Live Demo:** [https://spacecraft-dmy4.onrender.com](https://spacecraft-dmy4.onrender.com)  
**GitHub Repository:** [https://github.com/RidhiJain24/SpaceCraft](https://github.com/RidhiJain24/SpaceCraft)

The repository contains two independent packages (`backend/` and `frontend/`) and
automated API/browser suites under `tests/`. There is no root `package.json`; run commands
from the relevant package directory as shown below. SpaceCraft is already deployed and
publicly accessible. Production credentials, secrets and private keys are never committed
to GitHub. The production backend serves the frontend using a same-origin deployment with
`SERVE_FRONTEND=true`, keeping CSRF and session cookies first-party so mobile browsers that
block third-party cookies can still sign in.

## Contents

- [Screenshots](#screenshots)
- [Current Features](#current-features)
- [Architecture Overview](#architecture-overview)
- [Technology Stack](#technology-stack)
- [Getting Started](#getting-started)
- [Test Suites](#test-suites)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Floor Plan System (Enhancement 4)](#floor-plan-system-enhancement-4)
- [Real-Time Collaboration](#real-time-collaboration)
- [Version History & Restore](#version-history--restore)
- [Custom 3D Models (My Models)](#custom-3d-models-my-models)
- [Built-in Asset Catalogue & Licences](#built-in-asset-catalogue--licences)
- [Project Structure](#project-structure)
- [Security Notes](#security-notes)

## Screenshots

These captures are from the running application using throwaway demo data only; no real
user data is shown.

| Public landing page | Floor plan workspace |
|---|---|
| ![SpaceCraft landing page](docs/screenshots/landing.png) | ![Floor plan workspace with a two-room demo plan](docs/screenshots/floor-plan-workspace.png) |

![Floor plan workspace on a 390 px mobile viewport](docs/screenshots/floor-plan-mobile.png)

*Mobile view of the same demo floor plan.*

## Current Features

- **Accounts and sessions** — register, log in, log out, and stay signed in with an
  httpOnly JWT cookie. Mutating API requests are protected by CSRF tokens.
- **Dashboard and design library** — create, list, reopen, and delete saved room designs.
- **2D room editor** — pan/zoom floor plan with a 220-piece built-in catalogue (211 furniture
  pieces plus 9 architectural doors and windows), drag-and-drop placement, move/resize/rotate
  controls, finishes, custom proportions, and undo/redo history. Each furniture piece has a
  paired 2D top-view renderer and 3D procedural model. See
  [Built-in Asset Catalogue & Licences](#built-in-asset-catalogue--licences).
- **Architecture** — doors and windows placed on any wall, with width/height/finish/swing
  controls and real wall openings.
- **Layers** — reorder, rename, hide, lock, duplicate, and delete pieces; architecture and
  furniture are managed together.
- **Autosave and room setup** — metric/imperial rooms, manual save, unsaved-exit prompts,
  and a persistence layer that restores the exact saved layout.
- **3D room preview** — a Three.js / React Three Fiber rendering of the saved room with
  built-in furniture and architecture models.
- **My Models (custom 3D model library)** — upload self-contained `.glb` / `.gltf` files,
  manage them in a private per-user library, and preview the real stored geometry in an
  interactive 3D viewer. See [Custom 3D Models](#custom-3d-models-my-models).
- **Floor plan system (Enhancement 4)** — multi-room floor plans with rectangular, square,
  and custom polygon rooms, shared-wall detection, interior/exterior openings, attached
  bathrooms, custom uploaded model placement, whole-floor and single-room 3D views, and a
  cost planner with pricing settings, budgets, and lower-cost alternatives. See
  [Floor Plan System](#floor-plan-system-enhancement-4).
- **Real-time collaboration** — Owner, Editor, and Viewer roles; email invitations with
  accept/decline, revocation, and expiry; live member presence; Socket.IO synchronization of
  saved floor-plan changes; and revision-checked saves that detect concurrent edits. See
  [Real-Time Collaboration](#real-time-collaboration).
- **Version history and restore** - named manual snapshots, automatic milestone and
  pre-structural snapshots, duplicate prevention, retention limits, read-only historical
  previews with historical cost estimates, and revision-safe restore with a recovery
  snapshot and live collaborator notifications. See
  [Version History & Restore](#version-history--restore).
- **Production-aware foundation** - startup environment validation, configurable reverse
  proxy handling, private S3-compatible storage support, route-level code splitting,
  security headers and rate limiting, and a GitHub Actions CI workflow. See
  [Deployment](#deployment).

## Architecture Overview

```text
Browser (React 19 SPA)
  |-- REST /api/* (session cookie + X-CSRF-Token) --> Express 5 API --> MongoDB (Mongoose)
  |-- Socket.IO /socket.io (session cookie auth) ---> in-process Socket.IO gateway
  '-- private model bytes /api/models/:id/file <----- private storage (local dir or S3-compatible)
```

- **Frontend**: React 19 + React Router SPA built with Vite. The landing, login, register
  and 404 pages are loaded up front; dashboards, editors, floor-plan workspace, Room View
  and My Models are lazy-loaded route chunks. REST, upload and Socket.IO clients all use
  `VITE_API_BASE_URL` when set, otherwise the same origin. For same-origin production
  serving, `SERVE_FRONTEND=true` makes the backend serve `frontend/dist` together with the
  API and Socket.IO (recommended for mobile browsers and in-app webviews).
- **Backend**: Express 5 HTTP API and a Socket.IO server attached to the same HTTP server.
  Authentication uses a signed JWT in an httpOnly cookie plus a double-submit CSRF token
  for mutations. On startup the frontend verifies the session through a credentialed
  `GET /api/auth/me` request, so session restoration works without exposing tokens or
  relying on a JavaScript-readable cookie. When the built SPA is served from the API origin
  (`SERVE_FRONTEND=true`) or through a same-origin reverse proxy, CSRF and session cookies
  are first-party; split-origin deployments still work with exact CORS and
  `SameSite=None; Secure` cookies but depend on third-party cookies. Socket.IO joins are
  re-authenticated and role-checked server-side.
- **Data**: MongoDB stores users, designs, floor plans, floor-plan versions, collaboration
  invitations and custom model metadata. Model bytes are stored privately on the local
  filesystem (`backend/storage/models` by default) or in S3-compatible object storage; only
  opaque storage keys are kept in MongoDB.
- **Tests/CI**: Node scripts under `tests/` exercise the API, Socket.IO and multi-context
  browser flows against running servers and clean up their own throwaway data. GitHub
  Actions provisions an ephemeral MongoDB service container.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router, Vite, Tailwind CSS v4 |
| 2D editor | Konva / react-konva |
| 3D preview | Three.js, React Three Fiber, `@react-three/drei` |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| Auth / security | JWT in httpOnly cookie, CSRF token header, bcryptjs, CORS allow-list |
| Real-time | Socket.IO 4 attached to the Express HTTP server (WebSocket with polling fallback) |
| File uploads | Multer memory storage, private storage abstraction (local filesystem or S3-compatible object storage) |

## Getting Started

### Prerequisites

- Node.js 22 LTS recommended (minimum supported by the toolchain: Node 20.19+ or 22.12+;
  the backend declares `node >= 20`). npm is included with Node.js.
- MongoDB 7+ running locally for development, or a MongoDB connection string. The default
  local URI is `mongodb://127.0.0.1:27017/spacecraft`.
- Google Chrome only for the browser E2E suites (optional for normal development).

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env: set JWT_SECRET to a random value of at least 32 characters, e.g.
# node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm run dev
```

The API starts on `http://localhost:5000` by default. `npm start` runs it without watch
mode. Confirm it is ready with `GET http://localhost:5000/api/health` (returns `200` and
`database: "connected"` when MongoDB is reachable).

### Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` and `/socket.io`
(including WebSockets) to `http://localhost:5000`. For a production build run
`npm run build`; the static output is written to `frontend/dist` and can be previewed
locally with `npm run preview`.

Route pages other than the landing/auth screens are lazy-loaded, so the initial
landing/auth bundle stays small and the 2D editor, floor-plan workspace, 3D viewer and
model library load on demand. For a same-origin production deployment (recommended, and
required for mobile browsers that block third-party cookies), leave `VITE_API_BASE_URL`
unset, build the frontend, and start the backend with `SERVE_FRONTEND=true`:

```bash
cd frontend && npm run build
cd ../backend && SERVE_FRONTEND=true npm start
```

The backend then serves `frontend/dist` at `http://localhost:5000` alongside `/api` and
`/socket.io`; `FRONTEND_DIST_DIR` can override the default `<repo>/frontend/dist`
location. For a split frontend/API deployment, set `VITE_API_BASE_URL` in `frontend/.env`
(or the build environment) and set `CLIENT_ORIGIN` in the backend environment to the exact
public frontend origin. See [Deployment](#deployment).

### Test Suites

#### One-command E2E runner

With MongoDB, the API server (`API_BASE_URL`, default `http://127.0.0.1:5000`) and the
frontend dev server (`E2E_BASE_URL`, default `http://127.0.0.1:5173`) running, the
documented command for the complete local suite is:

```bash
node tests/run-e2e.cjs
```

Vite 8 shuts its dev server down when stdin reaches EOF. If you launch the frontend from
a detached background script instead of an interactive terminal, set `CI=true` on that
process (GitHub Actions already does) or keep its stdin open for the duration of the run.
The new feature suites also intercept `/@vite/client` in their test pages with a quiet
stub (no HMR WebSocket or automatic page reload), so a dev-server reconnect cannot detach
form fields mid-check; Vite still serves all application modules normally. Keep the host
awake for the duration of a full local run, since OS standby or a forced update restart
would interrupt the local servers and browser.

The runner checks that the local API health endpoint and frontend are reachable, runs all
eleven suites sequentially in isolated subprocesses (163 checks total: 120 legacy API/browser
checks plus 43 checks in the six structured suites, including the expanded-catalogue suite
and the same-origin production regression suite), streams live output, and exits non-zero if
any check fails. It prints and writes:

- **Self-contained HTML report** at `playwright-report/index.html` with passed, failed and
  skipped totals, a filterable per-suite table, error messages, and failure screenshots
  embedded as base64 so the file works offline. `playwright-report/results.json` holds the
  same normalized results in machine-readable form.
- **Failure artifacts** under `test-results/`: full-page screenshots in
  `test-results/screenshots/`, Playwright trace archives in `test-results/traces/`, complete
  stdout/stderr per suite in `test-results/logs/<suite>.log`, and structured per-suite JSON
  in `test-results/suites/<suite>.json`. The report links every trace and suite log.
- A summary table in the terminal plus the report, logs and trace folder paths.

Optional runner flags and environment variables:

- `node tests/run-e2e.cjs --only=app-e2e,models-e2e` runs a comma-separated subset of suite
  ids (the report then covers only that run).
- `E2E_SUITE_TIMEOUT_MS` overrides the per-suite timeout. `E2E_CHECK=<substring>` filters
  checks only when a new structured spec is run directly (for example
  `node tests/floorplan-e2e.cjs`); the unified runner always executes every check of each
  selected suite.
- Local runs are isolated integration tests. Every suite creates throwaway
  `@example.test` accounts and plans/designs/models using a unique scope, and removes only
  the records and uploaded model files it created. They never touch real user data.
- A full local run registers roughly 60 throwaway accounts. The API keeps its production
  registration safety limit (100 accounts per hour per IP) and login limits in process
  memory, so running the full suite several times within an hour against the same
  long-lived local backend process can produce `429` responses while registering test
  accounts. Restart the local API to reset its in-memory limiter buckets (data is
  untouched), or wait for the window to pass. CI starts a fresh API process for every run,
  and production smoke never registers accounts.

#### Production smoke tests (read-only)

Production checks live in a separate mode and are never mixed into local runs:

```bash
node tests/run-e2e.cjs --mode production
```

By default this targets the deployed frontend `https://spacecraft-frontend.onrender.com`
and API `https://spacecraft-dmy4.onrender.com` (override with `E2E_BASE_URL` /
`API_BASE_URL`). Once production is migrated to the recommended same-origin web service,
set both variables to that one origin so the smoke test checks the deployed SPA/API
pairing. The suite is strictly read-only: it never creates, edits, uploads or
deletes designs, floor plans, models or invitations. Public checks verify API health,
CSRF cookie/CORS bootstrap, anonymous `/api/auth/me` rejection, the landing page, the login
and registration forms, and the 404 fallback. Render cold starts are retried with long
navigation/check timeouts.

The credentialed check signs in only with a dedicated production smoke account supplied
through environment variables, visits the dashboard, model library and floor-plan list
without modifying anything, then logs out:

```bash
E2E_PROD_EMAIL='test-account@example.com' E2E_PROD_PASSWORD='…' \
  node tests/run-e2e.cjs --mode production
```

If `E2E_PROD_EMAIL` or `E2E_PROD_PASSWORD` is not set, that check is reported as **SKIP**
(not a failure) and the public checks still run. Keep the credentials in your shell or
secret store only; never commit them. The production report is written to the same
`playwright-report/index.html` and `test-results/` locations, replacing the previous run.

#### Individual suites

The unified runner invokes these scripts directly; each can also be run on its own with
MongoDB and the required local servers up:

- `node tests/collaboration-api.cjs` — REST + Socket.IO collaboration suite (31 checks).
  Creates and removes its own throwaway `collab-it-*@example.test` data. Optional
  overrides: `API_BASE_URL`, `CLIENT_ORIGIN`, `MONGODB_URI`.
- `node tests/collaboration-e2e.cjs` - Playwright multi-context browser suite (41 checks)
  covering roles, invitations, presence, live sync, conflict handling, reconnect catch-up,
  member removal, ownership transfer, deletion, mobile layouts, logout/login, refresh
  session restoration, and unauthenticated/expired-session redirects. Requires Chrome and
  `playwright-core` (`PLAYWRIGHT_CORE_PATH` or installed under `frontend/node_modules`).
  Optional overrides: `E2E_BASE_URL`, `API_BASE_URL`, `CHROME_PATH`, `MONGODB_URI`.
  It writes `tests/collaboration-e2e.last-run.json` and `tests/**/*.png` screenshots
  (both ignored by git).
- `node tests/versions-api.cjs` - REST + Socket.IO version history suite (17 checks)
  covering automatic snapshots, manual creation, validation, duplicate prevention, preview
  no-mutation, full restore integrity, recovery snapshots, permission/CSRF/cross-plan
  enforcement, revision conflicts, custom model references, retention pruning, plan-delete
  cleanup, and live events. Creates and removes `versions-it-*@example.test` data.
- `node tests/versions-e2e.cjs` - Playwright multi-context browser suite (18 checks)
  covering the history dialog, automatic and manual versions, duplicate UI, read-only
  preview, Viewer restrictions, restore conflicts, recovery snapshots, clean vs dirty
  collaborator restore handling, delete protection, pagination/search/filters, Room View
  entry points and restores, mobile fit, and collaboration/3D/Cost Planner regressions.
  It writes `tests/versions-e2e.last-run.json` and `tests/**/*.png` screenshots (ignored
  by git).

- `node tests/audit-api.cjs` - final audit REST regression suite (13 checks) covering
  security headers and CORS origin handling, frontend cross-origin CSRF credentials/token
  bootstrap and credentialed `/api/auth/me` session restore, production startup rejections
  (SameSite, insecure remote HTTP origin, missing built frontend), production host-only
  `SameSite=None; Secure` cookie and CORS behavior, matching/missing/invalid CSRF
  registration handling, unauthenticated route rejection, malformed/oversized payloads,
  cookie flags, tampered sessions, cross-user IDOR checks, login and model-upload rate
  limits, and logout cleanup. Creates and removes `audit-it-*@example.test` data.
- `node tests/app-e2e.cjs` - app-level browser suite (11 checks) covering the landing page,
  registration and login validation, duplicate registration and return paths, session
  persistence, logout, protected-route redirects, unknown design handling, room setup,
  dashboard design CRUD and delete confirmation, API input validation and account isolation,
  failed-request recovery, mobile navigation and accessibility basics (focus, dialog
  semantics, accessible names). Writes structured results and failure artifacts under
  `test-results/`.
- `node tests/editor-e2e.cjs` - 2D/3D room editor browser suite (11 checks) covering
  furniture add/move/resize/rotate/finish validation, layers rename/hide/lock/reorder/
  duplicate/delete, autosave and reload persistence, manual save, architectural doors,
  failed-save banner and retry, dirty exit choices, clear-room confirmation and undo, 3D
  preview lock/return, keyboard shortcuts, mobile editor drawers, and Escape-cancel of
  numeric, object-name and layer-rename edits without unwanted saves.
- `node tests/models-e2e.cjs` - custom 3D model library browser suite (4 checks) covering
  client and server validation (unsupported, empty, external-reference, corrupt, oversize),
  failed upload retry, throttled upload progress, filename-derived names, WebGL preview,
  search, rename validation/cancel, delete confirmation and reload persistence. Test files
  are generated programmatically and cleaned up with their throwaway accounts.
- `node tests/floorplan-e2e.cjs` - floor plan browser suite (11 checks) covering the plan
  list, create dialog validation and unit switching, share dialog and delete confirmation,
  workspace room dialog/rename/duplicate/delete, autosave failure and retry, save-before-
  leaving dialog, cost planner estimates/budgets/room scopes/alternatives, 3D floor view,
  shared viewer invitations and read-only workspace, mobile drawers, the 404 not-found page,
  load-error retry recovery, and Escape-cancel of plan name, room name, item label and
  numeric field edits with no PATCH request.
- `node tests/catalog-e2e.cjs` - expanded built-in catalogue suite (3 checks) covering
  metadata and paired 2D/3D coverage for all 220 entries, frontend/backend allow-list, name,
  finish and price parity, all 160 expanded furniture pieces persisted and rendered in the
  2D workspace and 3D floor view with authoritative server-side pricing, and library search
  metadata, placement, transforms, finish mapping, autosave/reload restoration and cost
  totals.
- `node tests/production-origin-e2e.cjs` - same-origin production regression suite (3
  checks). Starts the production server on a free loopback port with `SERVE_FRONTEND=true`
  and the built frontend, verifies SPA/API serving and cache headers, checks that a mobile
  Chrome profile with third-party cookies blocked still completes registration, session
  restore, protected routes, logout and login (with a negative control proving the profile
  blocks cross-site cookies), and repeats the desktop auth flow. It uses MongoDB like the
  other local suites, auto-builds `frontend/dist` if missing, and creates/cleans only its
  own throwaway accounts. The full runner's preflight still expects the local API and
  Vite dev server to be running.
- `node tests/production-smoke.cjs` - read-only production smoke suite (4 checks, one
  credential-gated) described above.

All local suites use throwaway `@example.test` accounts and clean up only their own test
records (and uploaded test model files). Legacy screenshots and `*.last-run.json` files are
local artifacts and are gitignored; the unified report, structured JSON, logs, traces and
screenshots live under `playwright-report/` and `test-results/` (also gitignored).

The browser suites and production smoke need two packages that are intentionally not
runtime dependencies: Google Chrome and `playwright-core`. For a clean local run you can
install `playwright-core` into a temporary directory and point the suites at it, for
example on Linux/macOS:

```bash
mkdir -p /tmp/spacecraft-pw
npm install --prefix /tmp/spacecraft-pw playwright-core
PLAYWRIGHT_CORE_PATH=/tmp/spacecraft-pw/node_modules/playwright-core \
  CHROME_PATH="$(command -v google-chrome || command -v chromium)" \
  node tests/run-e2e.cjs
```

On Windows set `CHROME_PATH` only if Chrome is not installed at
`C:/Program Files/Google/Chrome/Application/chrome.exe`. The GitHub Actions workflow in
`.github/workflows/ci.yml` performs these steps automatically against an isolated MongoDB
service container and an ephemeral `spacecraft_ci` database.

### Environment Variables

Backend configuration lives in `backend/.env` (see `backend/.env.example`). Never commit the
real `.env`. With `NODE_ENV=production`, startup requires `JWT_SECRET`, `MONGODB_URI`, and
`CLIENT_ORIGIN` (which must use `https://`, except loopback `http://localhost` is accepted
for local production-mode verification), requires `COOKIE_SAMESITE=none` (the production
default) so split cross-site deployments remain supported, and rejects
`COOKIE_SECURE=false`. `SERVE_FRONTEND=true` additionally requires a built frontend at
`FRONTEND_DIST_DIR` (default `<repo>/frontend/dist`).

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `5000` | API port (integer `1`–`65535`) |
| `NODE_ENV` | `development` | `development`, `production`, or `test`; any other value aborts startup |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/spacecraft` | MongoDB connection string (`mongodb://` or `mongodb+srv://`). **Required in production**; the local default is for development only |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Exact allowed browser origin for credentialed CORS and Socket.IO (scheme + host + optional port, no path/query/credentials). **Required and must use `https://` in production** (loopback `http://localhost`/`127.0.0.1` is allowed for local production-mode verification) |
| `SERVE_FRONTEND` | `false` | When `true`, the API server also serves the built SPA from `FRONTEND_DIST_DIR` (with SPA fallback) on the same origin as `/api` and `/socket.io`. Recommended in production so auth cookies are first-party; startup fails if `index.html` is missing |
| `FRONTEND_DIST_DIR` | `<repo>/frontend/dist` | Built frontend directory served when `SERVE_FRONTEND=true`. Relative paths resolve from the backend process working directory; the test suite can override it |
| `TRUST_PROXY` | `false` | Express `trust proxy` hop count used to derive `req.ip` for rate limiting. Set to an integer `1`–`20` when behind that many trusted reverse proxies (usually `1` on a PaaS); keep `false` when the API is directly exposed |
| `JWT_SECRET` | *(required)* | Session signing secret, minimum 32 characters. Short values and example/placeholder patterns are rejected at startup |
| `JWT_EXPIRES_IN` | `7d` | Session lifetime |
| `COOKIE_SAMESITE` | `none` in production, `lax` in development | Cookie SameSite policy (`lax`, `strict`, or `none`); invalid values abort startup. Production requires `none` (for cross-site HTTPS CSRF and session cookies) |
| `COOKIE_SECURE` | `true` in production | Secure cookie flag; forced on for `SameSite=None`; `false` is rejected when `NODE_ENV=production` |
| `MODEL_UPLOAD_MAX_MB` | `25` | Maximum size of one uploaded model file, in megabytes |
| `MODEL_MAX_PER_USER` | `20` | Maximum models per user (`0` disables the count cap) |
| `MODEL_STORAGE_QUOTA_MB` | `100` | Total stored bytes allowed per user, in megabytes |
| `MODEL_STORAGE_DRIVER` | `local` | `local` or `s3`; any other value aborts startup |
| `MODEL_STORAGE_LOCAL_DIR` | `storage/models` | Private local storage directory, relative to `backend/` or absolute |
| `MODEL_S3_BUCKET` | — | Required for the `s3` driver |
| `MODEL_S3_REGION` | — | Required for the `s3` driver (for Cloudflare R2 use `auto`) |
| `MODEL_S3_ENDPOINT` | — | Optional custom S3-compatible endpoint; must be an `http(s)` URL when set |
| `MODEL_S3_PREFIX` | — | Optional object key prefix |
| `MODEL_S3_FORCE_PATH_STYLE` | `true` when an endpoint is set | Path-style addressing for S3-compatible providers (strict boolean) |
| `MODEL_S3_ACCESS_KEY_ID` / `MODEL_S3_SECRET_ACCESS_KEY` | — | Optional static credentials; must be provided together, or both omitted to use the AWS default credential chain |
| `INVITATION_TTL_HOURS` | `168` | Lifetime of a pending collaboration invitation, in hours (`1`–`720`) |
| `INVITATION_RATE_LIMIT_PER_HOUR` | `30` | Maximum collaboration invitations one account can send per hour (`1`–`500`) |
| `VERSION_AUTO_RETENTION_MAX` | `20` | Maximum automatic snapshots kept per floor plan (`1`–`100`) |
| `VERSION_RETENTION_MAX` | `50` | Maximum total snapshots kept per floor plan (`1`–`500`); raised to at least `VERSION_AUTO_RETENTION_MAX` |

Startup validation fails fast with a message naming the invalid variable, without printing
its value, for: invalid `NODE_ENV`, `PORT`, `CLIENT_ORIGIN`, `COOKIE_SAMESITE`,
`COOKIE_SECURE`, `SERVE_FRONTEND`, `TRUST_PROXY`, or `MODEL_STORAGE_DRIVER`;
missing/short/placeholder `JWT_SECRET`; missing production `MONGODB_URI` or a malformed URI
scheme; `SERVE_FRONTEND=true` without a built `index.html`; and incomplete S3 configuration
(missing bucket/region, unpaired static keys, or a malformed endpoint).
Invitation and retention values outside their bounds are clamped to the nearest allowed
value.

Frontend build configuration is read by Vite from `frontend/.env` or the build environment:

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | *(empty = same origin)* | Optional absolute API URL/prefix (for example `https://api.example.com`) used by REST, uploads, and Socket.IO. Validated when the Vite config loads: must use `http(s)://` with no credentials, query, or hash, and production builds require `https://` (localhost is allowed for local builds). Baked into the bundle at build time; rebuild after changing it |
| `VITE_API_PROXY_TARGET` | `http://localhost:5000` | Development-only Vite proxy target for `/api` and `/socket.io` |

Cookie, CORS, and Socket.IO consistency:

- `CLIENT_ORIGIN` must be the exact browser origin (scheme, host, and port) that serves the
  frontend. In production, CORS and Socket.IO reject other origins.
- Socket.IO is served from the API server at `/socket.io` and authenticates with the
  httpOnly session cookie (`withCredentials: true`). When the frontend and API are on
  different origins, the client derives the Socket.IO URL from `VITE_API_BASE_URL` and the
  API host must allow WebSocket upgrades on `/socket.io`.
- Auth, session-hint, and CSRF cookies are host-only (never set a broad `Domain`, such as
  `.onrender.com`), use `Path=/`, and are `SameSite=None; Secure` in production. Development
  defaults to `SameSite=Lax`, which matches the localhost Vite proxy and HTTP development.
- `COOKIE_SAMESITE=none` requires HTTPS (`COOKIE_SECURE` is forced on). When the SPA and API
  are served from one origin (`SERVE_FRONTEND=true` or a same-origin reverse proxy), those
  cookies are first-party, so iOS Safari/ITP, Android privacy settings and in-app webviews
  that block third-party cookies still send them. Cross-site HTTPS services such as separate
  `*.onrender.com` frontend and API hosts can receive `Set-Cookie` in a browser request but
  have the cookie discarded under third-party-cookie blocking, which causes `CSRF_INVALID`
  on login/registration and lost sessions on reload. `onrender.com` is on the Public Suffix
  List, so its subdomains are different sites. Cookies remain `SameSite=None; Secure` for
  compatibility with split deployments, but same-origin serving is the supported
  mobile-safe production topology.

## Deployment

The repository is ready to deploy from GitHub, but it intentionally contains no provider
accounts, live secrets, custom domains, or Dockerfiles. SpaceCraft can run as one
same-origin Node.js web service that serves the built SPA, REST API and Socket.IO, plus a
MongoDB database (recommended), or as a separate static frontend bundle and long-lived
Node.js API process. Uploaded model files live in private local storage or S3-compatible
object storage.

### Hosting Options

| Component | Practical options | Trade-offs to verify with the provider |
|---|---|---|
| Single same-origin web service (recommended) | Render Web Services, Railway, Fly.io, or a VPS running Node 22 | Build `frontend/dist`, then serve SPA + API + Socket.IO from the backend with `SERVE_FRONTEND=true`. Cookies are first-party, no CORS split is needed, and `/socket.io` upgrades work on the same origin. Must keep one instance and a long-lived process. |
| Frontend (static SPA, split deployment) | Cloudflare Pages, Netlify, Vercel (Hobby/Pro), any static CDN, or a same-origin reverse proxy | Only recommended behind a same-origin reverse proxy that also routes `/api/*` and `/socket.io/*` to the API. A purely static host on a different site from the API relies on third-party cookies, which mobile browsers and in-app webviews often block. |
| API + Socket.IO | Render Web Services, Railway, Fly.io, or a VPS | Must support a long-lived Node 22 process and WebSocket upgrades on `/socket.io`. Provider "serverless" functions are not suitable because the app keeps an in-process Socket.IO server and in-memory rate-limit state. |
| Database | MongoDB Atlas (free/shared tier for a small demo, paid tier for production) or a managed MongoDB | Store the connection string as a secret, restrict network access, and enable backups appropriate to the data. Shared tiers have throughput, storage, and connection limits. |
| Model files | Cloudflare R2, Backblaze B2, AWS S3, or another S3-compatible bucket via `MODEL_STORAGE_DRIVER=s3` | Keep the bucket private; SpaceCraft serves bytes only through the authenticated owner-scoped API. Configure bucket, region, endpoint, and credentials. |
| Single VPS alternative | One small Linux VM running Node, MongoDB, and a reverse proxy | Fewer services and full control, but you own OS patches, TLS renewal, MongoDB backups, firewall rules, and process supervision. |

Cloud free tiers commonly sleep after inactivity, cap hours/bandwidth, or use ephemeral
disks, and exact prices/limits change; check each provider's current terms before choosing.
A sleeping API causes slow first requests and drops WebSockets until it wakes.

### Recommended Architecture

For production that works reliably on mobile browsers and in-app webviews, serve the SPA,
REST API and Socket.IO from one HTTPS origin, with MongoDB and model files kept off the web
service:

1. **Build the frontend for same-origin:** from the repository root run
   `npm --prefix frontend ci --no-audit --no-fund && npm --prefix frontend run build`.
   Leave `VITE_API_BASE_URL` unset/empty so the bundle calls relative `/api` and
   `/socket.io` URLs.
2. **Web service (SPA + API):** deploy the repository as one Node 22 web service with the
   root directory at the repository root. Use build command
   `npm --prefix backend ci --no-audit --no-fund && npm --prefix frontend ci --no-audit --no-fund && npm --prefix frontend run build`
   and start command `npm --prefix backend start`. Set `SERVE_FRONTEND=true` and
   `CLIENT_ORIGIN` to the service's exact public HTTPS origin (for example
   `https://app.example.com`). Health check path: `/api/health`. Do not enable multiple
   instances. The backend serves `frontend/dist` (override with `FRONTEND_DIST_DIR`) with
   an SPA fallback while `/api/*` and `/socket.io/*` stay on the API and Socket.IO server
   at the same origin. Building in the service's build command ensures `frontend/dist`
   exists at runtime because `dist/` is not committed.
3. **Database:** create a MongoDB deployment and set `MONGODB_URI` as a secret. If the API
   starts before MongoDB is reachable it runs in degraded mode and logs a warning; restart
   it once the database is available because it does not retry the initial connection.
4. **Model files:** create a private S3-compatible bucket and set
   `MODEL_STORAGE_DRIVER=s3` with the bucket/region/endpoint/keys. For Cloudflare R2, use
   region `auto` and the account's S3 endpoint. Set `MODEL_STORAGE_DRIVER=local` only if the
   host provides a persistent disk mounted at `MODEL_STORAGE_LOCAL_DIR`.
5. **Custom domains and TLS:** point one HTTPS hostname at the web service and use that
   exact origin in `CLIENT_ORIGIN`. Avoid split `*.onrender.com` frontend and API services:
   `onrender.com` is on the Public Suffix List, so the two hosts are cross-site, and
   browsers that block third-party cookies discard the CSRF/session cookies (login then
   fails with `CSRF_INVALID`). If a static frontend must stay on a separate host, route
   both the frontend and `/api/*` plus `/socket.io/*` (including WebSocket upgrades) through
   one same-origin reverse proxy. Split cross-site hosts remain compatible with
   `SameSite=None; Secure` cookies and exact `CLIENT_ORIGIN` CORS, but are subject to
   browser third-party-cookie blocking.

Production environment checklist:

| Where | Variable | Value / note |
|---|---|---|
| Backend | `NODE_ENV` | `production` |
| Backend | `PORT` | Usually supplied by the host; must be an integer `1`–`65535` |
| Backend | `MONGODB_URI` | Required in production; `mongodb://` or `mongodb+srv://` URI kept in a secret store |
| Backend | `CLIENT_ORIGIN` | Exact public HTTPS origin of the web service/frontend, e.g. `https://app.example.com` (no path) |
| Backend | `SERVE_FRONTEND` | `true` for the recommended single-service deployment; serves the built SPA from `FRONTEND_DIST_DIR` on the same origin |
| Backend | `FRONTEND_DIST_DIR` | Optional override for the built SPA directory; default `<repo>/frontend/dist` |
| Backend | `JWT_SECRET` | Random value of at least 32 characters, stored as a secret (never reuse the example) |
| Backend | `COOKIE_SECURE` | Omit (defaults to `true`) or set `true`; `false` is rejected |
| Backend | `COOKIE_SAMESITE` | `none` (also the production default; `lax`/`strict` are rejected in production). Cookies are first-party when the SPA and API share the origin |
| Backend | `TRUST_PROXY` | `1` behind one PaaS/reverse-proxy hop (verify the hop count); `false` if directly exposed |
| Backend | `MODEL_STORAGE_DRIVER` + S3 vars | `s3` plus `MODEL_S3_BUCKET`, `MODEL_S3_REGION`, optional endpoint/prefix, and either a paired key set or the host's workload credential chain |
| Frontend build | `VITE_API_BASE_URL` | Leave unset/empty for same-origin serving (`SERVE_FRONTEND=true` or a same-origin reverse proxy). Set to the HTTPS API URL only for split deployments; rebuild whenever it changes |
| Frontend build | `VITE_API_PROXY_TARGET` | Leave unset in production builds; it is only for the local Vite dev proxy |

For the separate-service alternative, set the backend `CLIENT_ORIGIN` to the exact
frontend origin and build the frontend with `VITE_API_BASE_URL` set to the HTTPS API URL.
The API then allows that exact origin with credentials enabled and serves host-only
`SameSite=None; Secure` cookies. This is how the existing split Render setup
(`https://spacecraft-frontend.onrender.com` calling `https://spacecraft-dmy4.onrender.com`)
works, but third-party-cookie blocking on mobile can still reject the cookies. Moving that
deployment to the same-origin model requires building the frontend with
`VITE_API_BASE_URL` unset, running the backend with `SERVE_FRONTEND=true` (so it serves
`frontend/dist`), and setting `CLIENT_ORIGIN` to that service's public origin; the old
static frontend origin is no longer needed unless fronted by a same-origin proxy. No code
change can make split cross-site hosts unaffected by third-party cookie blocking.

If using a separate frontend host or reverse proxy instead of `SERVE_FRONTEND=true`, route
both `/api/*` and `/socket.io/*` (including WebSocket upgrades) to the API under one HTTPS
origin, and leave `VITE_API_BASE_URL` empty. The Vite dev proxy is only for local
development, not a production server.

### Deployment Limitations

- **Single API instance:** Socket.IO uses the in-process adapter and rate limits live in
  process memory. Running multiple API instances would require a shared Socket.IO adapter
  (for example Redis) and shared rate limiting; restarting an instance clears its in-memory
  rate-limit buckets.
- **Persistent compute required:** WebSockets need a host that keeps the process alive and
  forwards upgrade requests. Serverless/edge function platforms are not a fit for the API.
- **Storage durability:** local model files are tied to the API filesystem. Use S3-compatible
  storage (or a persistent volume) so uploads survive restarts and redeploys.
- **Mobile third-party cookie restrictions:** browsers and in-app webviews that block
  third-party cookies (notably iOS Safari/ITP, WKWebView in-app browsers, and Android
  Chrome/WebView privacy settings) discard cross-site CSRF/session cookies even when they
  are `SameSite=None; Secure`. This is why production should serve the SPA and API from
  one origin (`SERVE_FRONTEND=true` or a same-origin reverse proxy). Login, registration,
  session restoration and logout work in that topology; split cross-site deployments keep
  failing in those browsers regardless of frontend retry logic.
- **HTTPS and edge headers:** production cookies require HTTPS. Configure the frontend host,
  reverse proxy, or CDN in front of the web service to send HSTS and a
  Content-Security-Policy; the app already sends `X-Content-Type-Options`,
  `X-Frame-Options`, and `Referrer-Policy`, and hides `X-Powered-By`.
- **No external scheduler required:** invitations expire lazily and version retention runs
  synchronously during writes. Large plans, uploads, and backups share the single API
  process's resources; size the instance accordingly.

### Continuous Integration

`.github/workflows/ci.yml` runs on pushes, pull requests, and manual dispatch with
read-only repository permissions. It uses an ephemeral `mongo:7` service container (not any
local or production database), Node 22 with npm caching, `npm ci` in both packages, a
production frontend build, and a temporary `playwright-core` install with the runner's
Chrome. A random `JWT_SECRET` is generated per run and masked before being passed to the
server. The workflow starts the API and Vite dev server against the isolated
`spacecraft_ci` database, waits for both health checks, and runs the unified local suite
with `node tests/run-e2e.cjs --mode local` (11 suites, 163 checks, including the
expanded-catalogue suite and the same-origin production regression suite). On failure it prints
server logs, and on every run it uploads the self-contained `playwright-report/` HTML report
and normalized results plus `test-results/` logs, structured JSON, failure screenshots and
traces, along with legacy `tests/*.png` and `tests/*.last-run.json` artifacts. Production
smoke tests (`--mode production`) are intentionally not part of CI because they require
network access and dedicated production test credentials. The workflow is configured in
the repository and has not run on GitHub during local preparation.

## Floor Plan System (Enhancement 4)

Enhancement 4 adds a separate multi-room planning workflow at `/floor-plans` (linked as
**Floor Plans** in the dashboard navigation). Single-room designs, the original room editor,
and their APIs are unchanged.

### Plans and workspace

- **Floor plans list (`/floor-plans`)** — create plans with a name, metric (`m`) or imperial
  (`ft`) units, and overall floor width/length (defaults swap when units change). Cards show
  floor size, room count, total area, and the server estimate; plans can be opened or deleted
  with confirmation.
- **Workspace (`/floor-plans/:id`)** — rename the plan inline, save manually, and see
  autosave status (debounced autosave plus manual **Save**). Leaving with unsaved changes opens
  a guard dialog to stay, save and leave, or discard. The workspace has a left panel for
  **Rooms** and the furniture/model **Library**, a central 2D canvas or 3D view, and a right
  panel for the **Inspector** and **Cost Planner**. Below 1280 px the side panels become
  slide-in drawers opened from the toolbar.

### Rooms, polygons, and shape editing

- Add rectangular or square rooms through the **Add room** dialog (name, type, shape,
  dimensions, with live area/perimeter preview). Types include living, bedroom, master
  bedroom, kitchen, dining, bathroom, **attached bathroom**, common bathroom, balcony,
  corridor/passage, storage, office, and custom.
- Placement is validated: rooms must fit inside the floor, cannot overlap existing rooms,
  and the dialog reports when no open floor space is available. New rooms are automatically
  placed against a nearby wall or open space when possible.
- **Draw custom polygons** with the Draw tool: click corners on the 2D canvas, undo the last
  point, press Enter or double-click to close, or press Escape/cancel. A single unified
  draw-mode banner names the pending room and shows the placed corner count.
- Polygon rooms can be reshaped in 2D/inspector/Rooms panel: add a corner at a wall midpoint,
  edit wall length, edit corner coordinates numerically, and remove added corners.
- Servers normalize room polygons (winding, duplicate points, rounding), recompute room
  bounds, area, perimeter, and shared walls, and reject self-intersecting polygons,
  overlapping rooms, out-of-bounds rooms, and degenerate edges/areas.

### Connections, shared walls, and openings

- Shared walls are detected automatically from touching room edges and reported with their
  length and connected room names.
- Openings are typed connections: interior `door` or `passage` between two rooms on a shared
  wall, or exterior `entrance` or `window` on a single room's exterior wall. Openings can be
  added, retyped, and removed from the Rooms panel/Inspector. Opening spans are validated so
  they stay on the wall and do not overlap another opening.
- Deleting a room prunes orphaned connections and stale per-room budgets automatically.
- Room geometry changes re-resolve shared walls and openings; the UI shows inline notices when
  an opening needs attention.

### Room View (editable single-room view)

- Clicking inside any room (rectangle or polygon, including inside walls/openings) selects it,
  highlights its boundary, and shows its name, dimensions, and actions; rooms can also be
  selected from the **Rooms** panel/drawer. **Open Room View** (or **Room View** in the view
  switcher) navigates to `/floor-plans/:id/rooms/:roomId` for that room.
- Room View is an editable workspace for the selected room, not a read-only preview. It loads
  the room's existing furniture, custom models, finishes, doors/windows/openings, and polygon
  shape from the shared plan. The 2D canvas fits arbitrary rectangular or L-/U-shaped polygon
  rooms and supports pan/zoom/fit, add/select/drag/resize/rotate/delete for catalog and uploaded
  furniture, opening selection and editing, and room properties (name, type, width, depth,
  flooring/wall/ceiling finishes).
- It reuses the floor plan topbar, library, inspector, layers, selection overlay, and
  plan-level undo/redo, save, and autosave. Every edit is validated against the full plan and
  persisted with the complete plan payload (`PATCH /api/floor-plans/:id`), so Room View, the
  Floor Planner 2D workspace, and 3D Floor View share one persisted plan. Unsaved changes are
  protected by the leave guard dialog (stay, save and leave, or discard).
- The **3D preview** toggle renders just that room (with cutaway, reset, zoom, and orbit) so
  furniture/finish edits can be verified in 3D; switch back to 2D to keep editing, or use
  **Back to floor plan** to return to the full plan with the room still selected.
- Existing single-room designs and the original room editor at `/editor` are unchanged and
  remain separately listed under **Designs**.

### Custom uploaded models in rooms

- The **Library** tab lists both the 220-piece built-in catalogue (211 furniture pieces and
  9 architectural doors/windows) and the user's uploaded **My Models** library
  (`.glb`/`.gltf`), with live availability. Uploaded models can
  be placed into any room like furniture and are saved on the floor plan as custom items with
  a `modelId` reference.
- If a referenced model is later deleted, existing plan items remain readable and are marked
  unavailable (`modelAvailable: false`): they render as placeholder footprints in 3D with a
  missing-model notice, and new placements of unavailable models are blocked. Deleting a
  floor plan does not delete uploaded models.

### 3D views

- **3D Floor** renders the whole floor in Three.js / React Three Fiber: room floors, exterior
  and shared walls (with thicker shared wall geometry), door/window/entrance/passage opening
  assemblies, built-in furniture, and cloned uploaded models loaded privately from
  `/api/models/:id/file`.
- Controls include **Cutaway** (hides wall segments near the camera; toggling removes/restores
  cut segments), zoom in/out, Fit, and Reset view; drag orbits the camera and wheel zooms.
  Camera framing fits arbitrary multi-room and polygon layouts.
- **Room View 3D preview** renders the selected room with its boundary walls, openings, floor,
  furniture, and custom models, including edits made in Room View's 2D editor; the full **3D
  Floor** view reflects the same persisted room edits. A render error boundary offers retry or
  return to 2D, and models that fail to load or are unavailable show a placeholder instead of
  breaking the scene.

### Cost planner, pricing, budgets, and alternatives

- Estimates are computed **server-side** by `POST /api/floor-plans/estimate` (and recomputed
  on save); any client-supplied `estimate`, totals, or availability fields are ignored.
- The Cost Planner shows floor-wide or per-room breakdowns across categories: furniture,
  flooring, walls, ceiling, lighting, electrical, doors & windows, kitchen, bathroom, storage,
  labour, and miscellaneous. Area/perimeter/wall figures come from the normalized geometry.
- **Pricing settings** (saved on the plan): currency (`INR`, `USD`, `EUR`, `GBP`, `AED`),
  labour mode (`area` rate per m² or `fixed` total), electrical rate per m², miscellaneous
  percentage, material rates for flooring/wall/ceiling finishes, custom materials (add,
  assign to rooms, protected while in use, remove when unused), and per-item unit price
  overrides for catalog items and custom models (with reset to defaults).
- **Budgets**: set an overall floor budget and/or per-room budgets; status shows unset,
  on-budget, or over-budget with remaining/overage amounts. Sending an explicit `0` for a room
  budget clears it; room budgets for rooms that no longer exist are rejected/pruned and
  unknown room keys are rejected.
- **Lower-cost alternatives** suggest a cheaper flooring material and mapped cheaper furniture
  pieces with estimated savings. Alternatives are only suggestions and are applied explicitly
  by the user.
- Assumptions shown in the UI: wall height `2.7 m`, wall area = perimeter × 2.7 m (openings
  not deducted), labour allocated by room area (or fixed total), miscellaneous percentage
  applied per room, interior door costs split between the two rooms, exterior openings charged
  to the owning room, and all defaults are illustrative rather than vendor quotations.

### API

All `/api/floor-plans` routes require an authenticated session; `POST`, `PATCH`, and `DELETE`
also require the `X-CSRF-Token` header from `GET /api/auth/csrf`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/floor-plans` | List plans the caller owns or collaborates on, with summaries and `role` / `canEdit` / `canManage` (plus non-owner `owner`) |
| `POST` | `/api/floor-plans` | Create a plan; returns normalized plan, shared walls, estimate |
| `POST` | `/api/floor-plans/estimate` | Compute a live estimate for an unsaved plan payload |
| `GET` | `/api/floor-plans/:id` | Get one accessible plan with shared walls, estimate, availability, and `access` (role and owner) |
| `PATCH` | `/api/floor-plans/:id` | Update an accessible plan as Owner or Editor (full validated payload, optional `expectedRevision`) |
| `DELETE` | `/api/floor-plans/:id` | Delete a plan (Owner only) |

Plan access is derived from the session. Users with no role on a plan receive `404`
`FLOOR_PLAN_NOT_FOUND`; Viewers attempting `PATCH` receive `403` `INSUFFICIENT_ROLE`; a
stale `expectedRevision` returns `409` `REVISION_CONFLICT`. Validation failures return `400`
with `code: "VALIDATION_ERROR"` and field-keyed `errors`. Sharing, membership, and invitation
routes are listed under [Real-Time Collaboration](#real-time-collaboration).

Server limits include 24 rooms per plan, 64 vertices per room (900 total), 80 items per room
(320 total), 64 connections, 60 pricing materials, 300 unit-rate keys, floor dimensions
1–60 m (3–200 ft), minimum room edge 0.3 m (1 ft), minimum room area 0.2 m², and opening
widths 0.5–4.5 m (1.5–15 ft).

## Real-Time Collaboration

Floor plans can be shared with other registered SpaceCraft accounts. Collaboration applies
only to the floor-plan workflow (`/floor-plans` and `/floor-plans/:id/...`); the original
single-room editor/designs and My Models endpoints remain private to their owners.

### Roles and permission matrix

| Capability | Owner | Editor | Viewer |
|---|---|---|---|
| Open plan, 2D/3D Floor, Room View, Library, Cost Planner | Yes | Yes | Yes (read-only controls) |
| Edit and save rooms, furniture, architecture, finishes, pricing, budgets | Yes | Yes | No |
| Delete floor plan | Yes | No | No |
| Invite by email, revoke pending invitations | Yes | No | No |
| Change collaborator roles, remove collaborators | Yes | No | No |
| Transfer ownership | Yes | No | No |
| See member emails, pending invites, activity history, and limits in Share dialog | Yes | No | No |
| Join live room, see presence, receive saved updates/access notices | Yes | Yes | Yes |
| View history, preview snapshots, receive live version/restore notices | Yes | Yes | Yes |
| Save manual versions, restore versions, delete non-protected versions | Yes | Yes | No |

Roles are resolved server-side on every REST and Socket.IO request from the plan's `user`
(Owner) and `collaborators` array (`editor` / `viewer`). A Viewer's write attempts are
rejected with `403 INSUFFICIENT_ROLE` regardless of the UI, and the interface hides or
disables editing controls, notes that the plan is view-only, and coerces presence to
`viewing`. Users with no role receive the same non-disclosing 404 / `ACCESS_DENIED` response
as for a missing plan, without project data.

### Invitations, sharing, and member management

- **Entry points:** every floor-plan card has a Share button, and the workspace/Room View
  topbar exposes Share plus a live presence cluster and connection pill. The owner's Share
  dialog lists members, invites people by email as Editor or Viewer, shows pending
  invitations with expiry and revoke actions, and records activity (accepted, declined,
  revoked, expired).
- **Validation:** invitation creation requires an authenticated Owner and only accepts
  `{ email, role }`. Unknown accounts return `404 USER_NOT_FOUND` ("No registered SpaceCraft
  account uses that email address..."), inviting yourself or an existing member returns
  `409 ALREADY_MEMBER`, and a second live invitation for the same plan and email returns
  `409 INVITATION_EXISTS`. A partial unique MongoDB index enforces one pending invitation per
  plan + email; handled invitations remain as an audit trail and allow a later re-invite.
- **Inbox and responses:** invited accounts see an Invitations badge and dialog fed by
  `GET /api/invitations`. Only pending, non-expired invitations addressed to the caller's
  user ID *and* current account email are returned. Accepting atomically claims the
  invitation, adds the caller as a collaborator (or retires it if access already exists), and
  returns plan/role/revision details. Declining records the response. Invitations are
  delivered in-app; SpaceCraft does not send email messages.
- **Expiry:** invitations carry `expiresAt` (`INVITATION_TTL_HOURS`, default 7 days). Expiry
  is applied lazily before invitation reads/writes, so no background worker is needed.
  Accepting or declining an expired invitation returns `410 INVITATION_EXPIRED`; revoking an
  already-expired invitation returns `409 INVITATION_EXPIRED`.
- **Lifecycle states:** `pending`, `accepted`, `declined`, `revoked`, `expired`. Only
  pending invitations can be accepted, declined, or revoked (`409 INVITATION_NOT_PENDING`
  otherwise).
- **Member management (Owner only):** change a collaborator between Editor and Viewer
  (`PATCH .../collaborators/:userId`), remove a collaborator (`DELETE .../:userId` with
  confirmation), or transfer ownership (`POST .../transfer`, confirmed). Ownership transfer
  atomically promotes the target Editor/Viewer to Owner, demotes the previous Owner to
  Editor, keeps the plan's contents and pending invitations, and updates live roles,
  permissions, and presence. Owners cannot be modified, removed, or targeted by a transfer
  (`CANNOT_MODIFY_OWNER`, `CANNOT_REMOVE_OWNER`, `CANNOT_TRANSFER_TO_SELF`).
- **Sanitized sharing directory:** non-owners can see member names, roles, and join dates,
  but never emails, pending invitations, activity history, or configured limits; those
  fields are omitted server-side (`invitations: []`, `limits: null`). Non-members cannot
  call the directory endpoint.
- **Rate limits:** invitation creation is limited per authenticated account per hour
  (`INVITATION_RATE_LIMIT_PER_HOUR`, default 30), other collaboration mutations are limited
  to 90 per minute, and invitation accept/decline responses to 60 per minute. Exceeding a
  limit returns `429 RATE_LIMITED`.

### Real-time architecture

- **Transport and auth:** Socket.IO is attached to the same Node HTTP server as Express at
  `/socket.io`; the browser singleton connects with credentials to the API origin. The
  handshake authenticates the existing httpOnly session cookie (no token is accepted via
  query string or payload): missing/invalid cookies fail with `UNAUTHENTICATED` or
  `SESSION_INVALID`. `allowRequest` and CORS enforce `CLIENT_ORIGIN` (with a development-only
  loopback equivalent on the same protocol/port). Expired sessions emit `session:expired` and
  disconnect; the client clears its auth state and returns the user to sign-in.
- **Rooms:** each socket joins its private `user:<userId>` room automatically. After an
  authenticated `floorplan:join`, the server re-checks current plan membership and role from
  MongoDB, joins `plan:<floorPlanId>`, and records presence. Sockets are evicted from the plan
  room when the user is removed or loses access.
- **Presence:** deduplicated per user across sockets/tabs and limited to `{ userId, name,
  role, status }` where `status` is `viewing` or `editing` (no emails or tokens). A member is
  `editing` only while an editable client has unsaved/saving work and their role can edit;
  Viewers are clamped to `viewing` even if a modified client requests `editing` (the ack
  reports `restricted: true`). Join/leave/disconnect, presence updates, role changes, and
  ownership transfers broadcast `presence:update` to the plan room. The workspace and Room
  View show viewing/editing indicators in the topbar cluster and (when open) the Share
  dialog.
- **Live updates:** successful saves emit `floorplan:updated` to the plan room with the new
  revision, timestamp, `updatedBy: { id, name }`, optional `clientId`, and the serialized
  plan. Clients that received their own save echo ignore it by `clientId`; the sender's
  `X-Client-Id` header (8–64 characters from `[A-Za-z0-9_-]`) is optional and invalid values
  are dropped rather than broadcast. Clean workspaces apply incoming saves directly; dirty
  workspaces keep their draft and show a remote-update banner with a reload path. Room View
  autosave and manual save both participate, so edits sync across Floor Plan workspace, Room
  View, and 3D views.
- **Access and lifecycle events:** role changes emit `floorplan:access-changed` and refresh
  permissions live; removal emits `floorplan:access-revoked` and evicts the socket; plan
  deletion emits `floorplan:deleted`, clears presence, and removes pending invitations.
  Invitation changes emit `invitations:changed` to the invitee and `collaboration:changed`
  to the plan room/owner; list pages refresh via `floorplans:changed` and
  `collaboration:changed`.
- **Connection UX and catch-up:** the frontend tracks Connecting / Connected / Reconnecting /
  Offline states. After reconnect it rejoins the active plan; the join ack returns the
  current role, `canEdit`, and `revision`, so a clean stale client reloads the latest plan
  (or refreshes access after role/removal changes) and a dirty client gets a remote-update
  banner.
- **Limits and scaling:** each socket has a 180-event / 10-second budget (a join costs 2
  events) and invalid/unauthorized/rate-limited requests are rejected with structured acks
  and `floorplan:error` where appropriate. Presence, per-socket budgets, and in-memory rate
  limit counters live in process memory, and realtime fan-out uses the in-process
  EventEmitter and default Socket.IO adapter. This is designed for a single API instance; a
  multi-instance deployment would need a shared Socket.IO adapter (for example Redis) and a
  shared rate-limit store.

### Revision checking and conflict handling

- Each floor plan has a monotonically increasing `revision` (starting at `0`; creation does
  not increment it, each successful save increments it by 1). Saves write atomically with a
  conditional update that requires edit access and, when supplied, a matching revision.
- Clients send `expectedRevision` with each `PATCH /api/floor-plans/:id`. Requests without
  `expectedRevision` (legacy callers) remain valid when the caller can edit; the current web
  client always sends it.
- If another save landed first, the stale write changes nothing and receives `409` with
  `code: "REVISION_CONFLICT"` and:
  ```json
  {
    "conflict": {
      "floorPlanId": "...",
      "expectedRevision": 4,
      "currentRevision": 5,
      "updatedAt": "...",
      "updatedBy": { "id": "...", "name": "Owner name" }
    }
  }
  ```
- The workspace and Room View show a conflict banner naming who saved the newer version,
  disable saving, and offer **Reload latest version**, which loads the server's current plan
  and clears the conflict. Local drafts are never silently overwritten: if a remote update
  arrives while you have a draft, a remote-update banner asks you to reload, and a conflict
  keeps your local draft visible until you reload (or leave the page).
- Concurrent saves are serialized by the revision check rather than merged automatically.
  There is no CRDT/OT merge or offline edit queue; simultaneous edits are detected and
  rejected (409) instead of silently overwriting each other, and autosave plus manual save
  keep working for the user whose revision is current. Named snapshots and version restore
  are described under [Version History & Restore](#version-history--restore).
- Disconnect/reconnect catch-up: after going offline, a clean client that missed updates
  reloads the latest revision when it rejoins; a dirty client is warned rather than losing
  edits.

### Collaboration REST API

All routes require an authenticated session through the existing cookie, and every mutating
route requires the `X-CSRF-Token` header from `GET /api/auth/csrf`. Payloads are validated
strictly; unexpected fields and malformed IDs are rejected.

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/floor-plans/:id/collaborators` | Any member | Members with role/owner flags/join dates; Owner also gets emails, invitations, and `limits`; others get sanitized data (`limits: null`) |
| `POST` | `/api/floor-plans/:id/collaborators/invite` | Owner | Body `{ email, role: "editor" \| "viewer" }`; `201` creates a pending invitation and returns its summary |
| `DELETE` | `/api/floor-plans/:id/collaborators/invitations/:invitationId` | Owner | Revoke a pending invitation |
| `PATCH` | `/api/floor-plans/:id/collaborators/:userId` | Owner | Body `{ role: "editor" \| "viewer" }`; updates the collaborator's role live |
| `DELETE` | `/api/floor-plans/:id/collaborators/:userId` | Owner | Remove a collaborator and revoke live access |
| `POST` | `/api/floor-plans/:id/collaborators/transfer` | Owner | Body `{ userId }`; transfers ownership to an existing collaborator and demotes the caller to Editor |
| `GET` | `/api/invitations` | Authenticated user | Pending, unexpired invitations addressed to the caller's account (plan name, inviter `{ id, name }`, role, timestamps, expiry) |
| `POST` | `/api/invitations/:id/accept` | Invited user | Accept a pending invitation; returns invitation and plan `{ id, name, role, revision }` |
| `POST` | `/api/invitations/:id/decline` | Invited user | Decline a pending invitation |

`GET /api/floor-plans` entries include `role`, `canEdit`, `canManage`, and `revision`; shared
plans (non-owner) also include `owner: { id, name }`. `GET /api/floor-plans/:id` includes
`access: { role, canEdit, canManage, isOwner, isViewer, owner: { id, name } }` and ignores
any client-supplied estimate or ownership fields. Errors use the standard shape
`{ status: "error", code, message }` (plus field-keyed `errors` for validation). Key
collaboration codes include `INSUFFICIENT_ROLE` (403), `FLOOR_PLAN_NOT_FOUND` /
`INVITATION_NOT_FOUND` / `USER_NOT_FOUND` / `COLLABORATOR_NOT_FOUND` (404),
`INVITATION_EXISTS` / `ALREADY_MEMBER` / `INVITATION_NOT_PENDING` / `REVISION_CONFLICT`
(409), `INVITATION_EXPIRED` (410 on accept/decline; 409 on revoke), `VALIDATION_ERROR` /
`CANNOT_MODIFY_OWNER` / `CANNOT_REMOVE_OWNER` / `CANNOT_TRANSFER_TO_SELF` (400), and
`RATE_LIMITED` (429).

### Socket.IO events

Handshake authentication happens on connection; every protected client event is
session-checked, payload-validated, and (for plan events) membership-checked.

**Client → server**

| Event | Payload | Ack / result |
|---|---|---|
| `floorplan:join` | `{ floorPlanId }` | Success: `{ ok: true, floorPlanId, role, canEdit, revision, presence }`, where each presence entry is `{ userId, name, role, status: "viewing" \| "editing" }`. Failure: `{ ok: false, code, message }` with `INVALID_PAYLOAD`, `ACCESS_DENIED`, `RATE_LIMITED`, `SESSION_EXPIRED`, or `SERVER_ERROR`; access/rate denials also emit `floorplan:error` to the socket. |
| `floorplan:leave` | `{ floorPlanId }` | `{ ok: true, floorPlanId }` or `{ ok: false, code, message }` |
| `floorplan:presence` | `{ floorPlanId, mode: "viewing" \| "editing" }` | `{ ok: true, floorPlanId, mode, restricted }`; Viewers requesting `editing` receive `mode: "viewing"` with `restricted: true`. Errors: `NOT_JOINED`, `INVALID_PAYLOAD`, `RATE_LIMITED`. |

**Server → client**

| Event | Audience | Payload |
|---|---|---|
| `presence:update` | Plan room | `{ floorPlanId, presence: [{ userId, name, role, status }] }` |
| `floorplan:updated` | Plan room | `{ floorPlanId, revision, updatedAt, updatedBy: { id, name } \| null, clientId: string \| null, floorPlan }` |
| `floorplan:deleted` | Plan room | `{ floorPlanId }` |
| `floorplan:error` | Requesting socket | `{ floorPlanId?, code, message }` |
| `floorplan:access-changed` | User room / plan room | `{ floorPlanId, change }` (for example `role-changed`, `ownership-transferred`) |
| `floorplan:access-revoked` | User room | `{ floorPlanId, reason: "removed" }` |
| `collaboration:changed` | Plan room + Owner user room | `{ floorPlanId, change, userId? }`; `change` is `invited`, `invitation-revoked`, `invitation-accepted`, `invitation-declined`, `role-changed`, `member-removed`, or `ownership-transferred` |
| `invitations:changed` | User room | `{ reason }` — invitee inbox refetch signal |
| `floorplans:changed` | User room | `{ reason }` — plan list/card refresh signal |
| `floorplan:versions-changed` | Plan room | `{ floorPlanId, change: "created" \| "deleted", actor: { id, name } \| null, version }` — manual version created/deleted (see [Version History & Restore](#version-history--restore)) |
| `floorplan:restored` | Plan room | `{ floorPlanId, revision, restoredAt, restoredBy, version, recoveryVersion, recoverySnapshotCreated, clientId, floorPlan, unavailableCustomModels }` — plan restored from a snapshot |
| `session:expired` | Socket being disconnected | `{ code: "SESSION_EXPIRED", message }` |

Collaboration broadcasts never include emails, password hashes, session tokens, or CSRF
tokens; model-affecting events carry only `{ id, name }` for the acting user.

## Version History & Restore

Floor plans keep an append-only history of named version snapshots. Each snapshot stores the
complete restorable project state, can be previewed read-only with its historical cost
estimate, and can be restored by an Owner or Editor without silently overwriting newer
concurrent edits. Version history is available only for floor plans (`/floor-plans/:id` and
`/floor-plans/:id/rooms/:roomId`); the original single-room editor and My Models are
unchanged.

### History workspace UI

- **Entry points:** a **History** button in the floor plan workspace and Room View topbars
  opens the Version History dialog. It lists versions newest-first with name, version number,
  manual/automatic label, kind (`Milestone`, `Before structural change`, `Recovery`), creator
  name and role at creation, timestamp, revision, description, and summary details
  (room/item counts, area, estimate, budget).
- **Browsing:** search by name, description, creator, or plan name; filter All / Manual /
  Automatic; load older versions 20 at a time; clear filters from the filtered empty state.
  Loading skeletons, an error state with retry, and an empty state with save/clear actions
  are included. The list stays live: creating or deleting a version refreshes open dialogs
  of collaborators without resetting the current view.
- **Save Version:** Owners and Editors can open **Save Version**, enter a required name
  (trimmed, 1–80 characters) and optional description (up to 500 characters). Saving captures
  the last persisted server state (not uncommitted local edits) and shows a warning when the
  page has unsaved edits. If the exact state already exists, the dialog shows which version
  holds it with a **Preview existing version** action instead of creating a duplicate. If
  the persisted revision changed, the dialog offers to reload the latest plan.
- **Read-only preview:** selecting **Preview** opens a clearly marked
  **Historical preview · Read-only** view with a read-only 2D floor canvas, room list and
  finishes, openings and items counts, the historical cost estimate, a
  **Matches current plan** / **Differs from current plan** badge, and a notice for custom
  models that no longer exist. Preview never modifies the active floor plan.
- **Restore:** Owners and Editors can choose **Restore version** from a preview, confirm
  that the current plan will be replaced, and optionally reload the latest plan on conflict.
  Viewers see a read-only explanation and no save/restore/delete controls.
- **Room View:** the same dialog is available inside Room View. Restoring a version that no
  longer contains the open room shows a safe "room isn't here" state with links back to the
  floor plan or room list. Restoring a version that still contains the room keeps Room View
  open.
- **Delete:** Owners and Editors can delete non-latest versions that do not match the current
  plan state, after inline confirmation. Protected versions return a clear error.
- **Responsive layout:** on mobile widths the dialog, list, preview, forms and confirmations
  fit the viewport without horizontal overflow.

### Manual and automatic snapshots

| Trigger | Source / kind | Name | Notes |
|---|---|---|---|
| Plan creation | `automatic` / `milestone` | `Initial version` | First snapshot (`revision` 0); created after the plan is created |
| Structural `PATCH` (before change) | `automatic` / `before-structural-change` | `Before structural changes` | Saved before applying a structural change so it can be undone; deduplicated against existing snapshots |
| Structural `PATCH` (after change) | `automatic` / `milestone` | `Layout milestone` | Saved after the change commits, with the new revision |
| Restore (before replacing state) | `automatic` / `recovery` | `Recovery before restoring v<number>` | Safety snapshot of the current persisted state before the restore; deduplicated |
| Manual **Save Version** | `manual` / `manual` | User-entered (required) | Captures the current persisted state with the caller as actor |

- **Structural change detection:** a `PATCH` is structural when it changes the plan units,
  overall width/length, room count/type/position/polygon, or connection
  count/type/endpoints/position/width. Adding, moving, resizing, retyping, reshaping, or
  deleting rooms and openings triggers pre/post automatic snapshots. Furniture placement,
  finishes, pricing, budgets, and names do **not** trigger automatic snapshots, so autosave
  does not create a snapshot per save.
- **Deduplication:** every snapshot has a SHA-256 fingerprint of the canonical normalized
  state; a unique per-plan index guarantees the same state is never stored twice. Automatic
  triggers return the existing snapshot instead; manual saves and restores receive
  `409 DUPLICATE_VERSION`. Because of dedupe, saving a structural change whose pre-state
  already exists (for example immediately after creating the plan) produces one new snapshot
  rather than two.
- **Failed or stale updates:** a `PATCH` rejected for validation, permission, or revision
  conflict creates no snapshots. Snapshot creation failures after a committed save are
  logged and never roll back or fail the user's save.

### Snapshot structure

A version document stores:

- `floorPlan` reference, monotonic per-plan `versionNumber`, `name`, `description`;
- `createdBy` (user ID), `createdByName`, `createdByRole` (`owner` or `editor`) — the actual
  authenticated caller, never a client-supplied actor;
- `source` (`manual` or `automatic`), `kind` (`manual`, `milestone`,
  `before-structural-change`, or `recovery`);
- `revision` (the floor plan revision the snapshot was taken at) and timestamps;
- `state`: the exact normalized restorable payload produced by the shared floor-plan
  validator, containing only `name`, `unit`, `width`, `length`, `rooms`, `connections`,
  `pricing`, and `budget`. Room geometry/polygons, types, finishes, openings, furniture and
  custom model placements, item positions/sizes/rotation/visibility/locking/layer order,
  pricing overrides, custom materials, and budgets are all included;
- `fingerprint` (SHA-256 of canonical state) and a compact `summary` (plan name, room/
  connection/item counts, area, currency, historical estimate, budget total).

Transient UI state (selection, camera/view, open panels, active tab, unsaved drafts) is
never captured. Computed fields (shared walls, estimate, derived room dimensions/areas,
built-in finish properties, `modelAvailable`) are rendered by the same server serializer
used for live plans. Private model storage keys, file paths, user emails, and credentials are
never stored in or returned from snapshots; custom model items keep only their `modelId`
reference.

### Preview and restore workflow

1. **Preview:** `GET /api/floor-plans/:id/versions/:versionId` validates the snapshot and
   returns `{ status, version, preview: { historical: true, readOnly: true, floorPlan,
   estimate, matchesCurrent, unavailableCustomModels }, currentRevision, access }`. The
   historical `floorPlan` is serialized with `revision` set to the snapshot revision and
   normalizes any custom model whose library record was deleted to `modelAvailable: false`.
2. **Confirm:** `POST /api/floor-plans/:id/versions/:versionId/restore` requires
   `{ expectedRevision, confirm: true }` from an Owner or Editor. A missing/false `confirm`
   returns `400 CONFIRMATION_REQUIRED`.
3. **Verify:** the backend re-resolves the caller's role from the session and current plan,
   verifies the version belongs to that same floor plan, compares `expectedRevision` with
   the current plan revision (returning `409 REVISION_CONFLICT` if newer changes exist), and
   re-validates both the snapshot state and current state.
4. **Recovery snapshot:** before modifying the plan, an automatic recovery snapshot of the
   current persisted state is created (or an identical existing snapshot is reused). If
   creating it fails, restore stops with `500 RECOVERY_SNAPSHOT_FAILED` and the plan is
   untouched.
5. **Atomic replacement:** a conditional `findOneAndUpdate` requires edit access and the
   matching revision, replaces all restorable fields, sets the editor, and increments
   `revision` by 1. If another write wins the race, the update changes nothing, the request
   returns `409 REVISION_CONFLICT` with the newer revision/editor, and the recovery snapshot
   remains (deduplicated) as a safety record.
6. **History and cleanup:** the restore never deletes or rewrites older versions; retention
   pruning protects the restored version and the recovery snapshot for that operation.
7. **Broadcast:** a successful restore emits `floorplan:restored` to the plan room including
   the new revision, restored version summary, recovery version summary, restored plan, and
   acting user. Clean collaborators apply the restored plan immediately and see a notice
   naming who restored which version and where the previous state was preserved. Clients
   with unsaved local edits or an in-flight save keep their draft, cancel pending autosave,
   cannot overwrite the restored state, and see a warning banner with
   **Reload latest version**; reloading clears the stale draft and ignores any late stale save
   response.
8. **Response:** `{ status, message, floorPlan, revision, restoredAt, restoredVersion,
   recoveryVersion, recoverySnapshotCreated, unavailableCustomModels }`. When the recovery
   snapshot deduplicated to an existing version, `recoverySnapshotCreated` is `false` and
   `recoveryVersion` is that existing summary.

### Permissions

All version operations resolve the caller's role server-side from the plan owner and
collaborators; client-supplied IDs, roles, or actor names are ignored. Non-members and
non-existent plans/versions receive non-disclosing `404 FLOOR_PLAN_NOT_FOUND` /
`VERSION_NOT_FOUND` (including version IDs from another plan).

| Action | Owner | Editor | Viewer | Non-member |
|---|---|---|---|---|
| List history, search/filter, open preview | Yes | Yes | Yes | No (404) |
| Receive live `floorplan:restored` / `floorplan:versions-changed` events | Yes | Yes | Yes | No |
| Save manual version | Yes | Yes | No (`403 INSUFFICIENT_ROLE`) | No (404) |
| Restore a version | Yes | Yes | No (`403 INSUFFICIENT_ROLE`) | No (404) |
| Delete a non-protected version | Yes | Yes | No (`403 INSUFFICIENT_ROLE`) | No (404) |
| Trigger automatic snapshots through structural saves | Yes | Yes | No (`PATCH` is rejected) | No |

All mutating version routes require authentication and the `X-CSRF-Token` header. Version
creation, restore, and deletion are rate-limited to 60 requests per minute per account
(`429 RATE_LIMITED`).

### Retention policy

- `VERSION_AUTO_RETENTION_MAX` (default 20, range 1–100) caps automatic snapshots per floor
  plan. The oldest automatic snapshots are pruned first.
- `VERSION_RETENTION_MAX` (default 50, range 1–500, always at least the automatic cap) caps
  all snapshots per plan. When the total is exceeded, the oldest automatic snapshots are
  pruned first and then the oldest manual snapshots.
- The newest snapshot is never deleted automatically. The just-created version, restored
  version, and recovery snapshot from an in-progress restore are protected during that
  operation's pruning pass (unless the hard total limit still requires removing them).
- Manual `DELETE` refuses the latest version and any version whose state matches the current
  floor plan state with `409 VERSION_PROTECTED`, so the current state always has a
  checkpoint. Deleting a floor plan best-effort deletes its version documents.

### Version history REST API

All routes require an authenticated session and are scoped to one floor plan; `POST` and
`DELETE` also require `X-CSRF-Token`.

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/floor-plans/:id/versions` | Any member | Paginated summaries newest-first. Query: `q` (max 80 chars; matches name, description, creator name, plan name), `source` (`manual` \| `automatic`), `page` (default 1), `limit` (default 50, max 100). Returns `{ status, versions, total, page, limit, totalPages, hasMore, latestVersionNumber, currentRevision, policy: { autoRetentionMax, retentionMax }, access: { role, canEdit, canManageVersions } }`. List items omit `state` and `fingerprint`; each includes `isLatest`. |
| `POST` | `/api/floor-plans/:id/versions` | Owner, Editor | Body `{ name, description?, expectedRevision? }` (unknown fields rejected). Captures the persisted plan as a manual snapshot; returns `201 { status, message, version, policy }`. Blank/oversized/invalid fields return `400 VALIDATION_ERROR`; duplicate state returns `409 DUPLICATE_VERSION` with `existingVersion`; optional stale `expectedRevision` returns `409 REVISION_CONFLICT`. |
| `GET` | `/api/floor-plans/:id/versions/:versionId` | Any member | Read-only preview including historical serialized plan and estimate; never mutates the plan. Invalid stored snapshot returns `422 VERSION_INVALID`. |
| `POST` | `/api/floor-plans/:id/versions/:versionId/restore` | Owner, Editor | Body `{ expectedRevision, confirm: true }` (unknown fields rejected). Restores complete state, creates/reuses recovery snapshot, increments revision, broadcasts restore. Errors: `400 CONFIRMATION_REQUIRED` / `VALIDATION_ERROR`, `403 INSUFFICIENT_ROLE`, `404 VERSION_NOT_FOUND`, `409 REVISION_CONFLICT`, `422 VERSION_INVALID` / `PLAN_STATE_INVALID`, `500 RECOVERY_SNAPSHOT_FAILED`. |
| `DELETE` | `/api/floor-plans/:id/versions/:versionId` | Owner, Editor | Deletes a non-protected version; returns `200 { status, message, deletedVersion }`. Latest or currently-matching snapshots return `409 VERSION_PROTECTED`. |

### Socket.IO version events

These are server → client events in the plan room; clients do not send them.

| Event | Audience | Payload |
|---|---|---|
| `floorplan:restored` | Plan room | `{ floorPlanId, revision, restoredAt, restoredBy: { id, name, role } \| null, version, recoveryVersion, recoverySnapshotCreated, clientId: string \| null, floorPlan, unavailableCustomModels }` |
| `floorplan:versions-changed` | Plan room | `{ floorPlanId, change: "created" \| "deleted", actor: { id, name } \| null, version }` — emitted on manual version creation and deletion, not on restore (restore uses `floorplan:restored`) |

Actors in these events contain only `{ id, name, role? }`, never emails, tokens, or storage
keys. A client that performs a restore receives its own event with its `X-Client-Id` echoed;
it ignores its own echo to avoid duplicate handling. Clean clients refresh their layout,
room lists, and Room View state from the event or refetch; dirty/saving/conflicting clients
never apply the event over local edits and instead show the restore warning and reload
action.

### Limitations

- A snapshot is a whole-plan JSON document; there is no field-level diff view, merge, or
  CRDT/OT reconciliation. Restoring replaces the entire restorable state, and concurrent
  edits are rejected via `409 REVISION_CONFLICT` rather than merged.
- The current client saves the persisted server state; uncommitted local drafts must be
  saved before creating a manual version, and restore discards unsaved local edits only
  after confirmation/reload.
- Automatic snapshots are created synchronously around structural saves and restore in the
  API process; if an automatic snapshot after a committed save fails, the save still stands
  and the failure is logged.
- Custom model library files are not versioned or deleted by history cleanup. Snapshots keep
  `modelId` references; if a model was removed from My Models it is flagged unavailable in
  preview/restore and rendered as a placeholder rather than failing the restore.
- Retention counts are per floor plan and configurable only through environment bounds;
  deleted versions cannot be recovered. There is no cross-plan version copy/import.
- Real-time version/restore events use the in-process Socket.IO adapter, matching the
  single-instance collaboration architecture described above.

## Custom 3D Models (My Models)

Enhancement 3A adds a private per-user library at `/models` (linked as **My Models** in the
dashboard navigation). It remains separate from the single-room editor; uploaded models can
also be placed into floor plan rooms as described above.

### Uploading

- Supported formats: `.glb` (binary glTF 2.0) and `.gltf` (JSON glTF 2.0).
- **Self-contained files only.** Buffers and images must be embedded (in GLB chunks or
  `data:` URIs). External `.bin` files, texture files, or any non-`data:` resource URI are
  rejected with an explanation of how to fix the export.
- Default limits: 25 MB per file, 20 models per user, and 100 MB total per user. All three
  are configurable through the environment variables above. Both count and storage quota
  are enforced server-side under a per-user lock, including concurrent upload attempts.
- Drag-and-drop or use the file picker. The dialog shows the selected filename, format,
  size, live upload progress, cancellation, and clear success or error feedback.
- Display names are optional; otherwise the name is derived from the filename. Names are
  trimmed, length-limited, and stripped of control characters.

### Server-side validation

- Extension and declared MIME type must agree with the format.
- **GLB:** checks magic bytes, version 2, declared total length, chunk alignment, a valid
  first JSON chunk, optional single BIN chunk, and no trailing junk.
- **glTF:** requires UTF-8 JSON (BOM tolerated), a JSON object, and `asset.version` `"2.0"`.
- Embedded data URIs are decoded and checked for allowed image/buffer MIME types and
  matching byte lengths.
- Structure limits guard against abuse: scenes, nodes, meshes, primitives, accessors,
  buffer views, buffers, materials, textures, images, samplers, animations, skins, and
  cameras all have caps, and references between them are validated (including node-cycle
  detection).
- Original filenames are sanitized for display. Files are stored under opaque random UUID
  keys (never user-supplied paths), and the API never returns server paths, storage keys,
  or credentials.

### Storage

- Storage is behind a private provider abstraction in `backend/src/storage/modelStorage.js`.
- **Local (default):** files are written under `backend/storage/models` (or
  `MODEL_STORAGE_LOCAL_DIR`) and are never exposed by Express static middleware. Only
  authenticated owners can fetch bytes through `GET /api/models/:id/file`. The
  `backend/storage/` directory is gitignored.
- **S3-compatible:** set `MODEL_STORAGE_DRIVER=s3` with bucket/region and either an IAM
  role/default credential chain or static keys. This works with AWS S3, Cloudflare R2,
  MinIO, Backblaze B2, and similar services. Use `MODEL_S3_ENDPOINT` and path-style
  settings for non-AWS providers.
- Uploads write the stored file first, then create the database record; if the record
  fails, the stored file is removed. Deletes remove the record and stored file, restoring
  the file if the database delete fails. Missing files report `MODEL_FILE_MISSING` on
  fetch, and deleting a model with an already-missing file still removes its record.
- Local filesystem storage is suitable for local development and single-instance
  deployments. For durable cloud deployments use the S3 driver (or mount persistent
  storage yourself), since local storage is tied to the server instance.

### Library UI

- **My Models** page lists each model's name, format, file size, upload date, and original
  filename, with live usage against the configured count/quota limits.
- Search filters by display name (case-insensitive), with loading skeletons, empty-library,
  no-matches, and fetch-error states with retry.
- Rename and delete actions live on each row; delete requires confirmation and warns that
  the stored file is permanently removed.
- **Preview** lazy-loads a Three.js / React Three Fiber viewer for the actual stored file
  (fetched privately with the session cookie). It auto-frames the model's bounding box,
  centers it on a neutral studio floor, and provides orbit (drag), zoom (wheel/pinch), pan
  (right-drag), and a **Reset view** control. It uses neutral lights, a demand-based render
  loop, shows loading/error states with retry, and disposes renderer resources on close.
  Draco mesh compression, meshopt compression, KTX2 textures, external references, and
  models with no visible geometry are reported with friendly messages. Models are shown
  as-is; animations are not played.

### API

All `/api/models` routes require an authenticated session. `POST`, `PATCH`, and `DELETE`
also require the `X-CSRF-Token` header obtained from `GET /api/auth/csrf`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/models` | List the caller's models plus `usage` and configured `limits` |
| `POST` | `/api/models` | Upload a model (`multipart/form-data`: `model` file, optional `name`) |
| `GET` | `/api/models/:id` | Metadata for one owned model |
| `GET` | `/api/models/:id/file` | Private model bytes for preview/download |
| `PATCH` | `/api/models/:id` | Rename a model (`{ "name": "..." }`) |
| `DELETE` | `/api/models/:id` | Permanently delete the model record and stored file |

Ownership is always derived from the authenticated session; clients cannot supply or
change an owner. Requests for another user's model return `404` (not `403`) to avoid
revealing that the record exists.

Error responses use `{ "status": "error", "code": "...", "message": "..." }` (plus
`errors` for validation failures). Representative codes include `MODEL_TOO_LARGE`,
`UNSUPPORTED_MODEL_FORMAT`, `UNSUPPORTED_MODEL_TYPE`, `INVALID_MODEL_FILE`,
`UNSUPPORTED_MODEL_VERSION`, `EXTERNAL_RESOURCE_NOT_ALLOWED`, `MODEL_TOO_COMPLEX`,
`MODEL_LIMIT_REACHED`, `MODEL_STORAGE_QUOTA_EXCEEDED`, `MODEL_NOT_FOUND`,
`MODEL_FILE_MISSING`, and `MODEL_STORAGE_UNAVAILABLE`.

## Built-in Asset Catalogue & Licences

SpaceCraft ships a built-in planning catalogue of **220 assets**: **211 furniture pieces**
and **9 architectural doors and windows**.

- **Furniture coverage** — the original 51 furniture pieces keep their established IDs,
  names, default finishes and bespoke 2D/3D renderers, now with added style, tag, material and
  illustrative price metadata. The 160 expanded pieces cover living (26), bedroom (22),
  dining (24), kitchen (19), office/study (18), bathroom (14), storage (16), and
  lighting/decor/rugs (21).
- **Styles** — Modern, Contemporary, Scandinavian, Minimalist, Luxury and Industrial.
- **Metadata** — every furniture entry has a stable ID, display name, category, default
  width/depth, style, tags, materials, finish options drawn from the seven shared finishes
  (`linen`, `clay`, `olive`, `walnut`, `oak`, `charcoal`, `brass`), default finish and an
  illustrative INR price. The frontend catalogue and backend allow-list/estimator share the
  same IDs, names, default finishes and unit rates.
- **Paired 2D/3D** — every expanded piece has a 2D top-view renderer and a matching 3D
  procedural model, organised into 25 parametric families driven by per-asset traits, with
  heights and prices reflected in the 3D viewer and cost planner. Architectural doors and
  windows retain their existing 2D/3D renderers and only gain catalogue metadata.

### Source and licence

All built-in 2D shapes and 3D models are original procedural code authored for this
repository (React/Konva vector geometry and Three.js / React Three Fiber primitives). No
third-party models, textures, photographs, icons, or scraped or hotlinked assets are
included in the built-in catalogue, and no external asset downloads are performed at
runtime. The built-in assets are provided under the same terms as the SpaceCraft source
repository; no separate third-party asset licence or attribution file is required. Names,
dimensions, material descriptions and prices are original illustrative planning data, not
manufacturer specifications or quotations. User-uploaded `.glb`/`.gltf` models remain the
property of their uploaders and are stored privately per account.

### Limitations

- Procedural 2D silhouettes and 3D geometry are stylised planning representations rather
  than photorealistic or manufacturer-exact CAD. Details are simplified for interactive
  performance on large plans.
- Assets within a parametric family share a builder with distinct trait-driven proportions,
  details, finishes and dimensions; they are not individually sculpted one-off meshes.
- Dimensions, material lists and prices are editable illustrative defaults for layout and
  early-stage cost planning, not vendor quotes.
- Custom uploaded models are not covered by the built-in catalogue licence.

## Project Structure

```text
backend/
  src/
    config/        environment configuration
    controllers/   auth, design, floor plan, invitation, model handlers
    middleware/    auth, CSRF, upload, database guard, errors
    models/        Mongoose schemas (User, Design, FloorPlan, FloorPlanVersion,
                   CollaborationInvitation, CustomModel)
    realtime/      Socket.IO gateway (cookie auth, rooms, presence, event fan-out, limits)
    routes/        Express routers
    services/      collaboration event bus, invitation lifecycle helpers, version
                   snapshots / fingerprints / retention
    storage/       private model storage abstraction (local / S3)
    utils/         validation, floor-plan geometry/estimate, model validation,
                   collaboration role/access helpers, rate limiting
  storage/         gitignored local model uploads
  .env.example
frontend/
  src/
    collaboration/ role labels, role descriptions, invitation status helpers
    components/    UI, dashboard, editor, model dialogs, and collaboration/
                   (ShareDialog, VersionHistoryDialog, InvitationsButton,
                   presence/role/connection UI)
    context/       auth and realtime socket providers
    customModels/  glTF/GLB preview loading and Three.js stage
    editor/        catalogue data, expanded catalogue metadata (catalog/) and 2D
                   editor/shape internals
    editor3d/      built-in 3D models (including expanded parametric families) and
                   room viewer
    floorplan/     2D floor canvas, workspace, rooms/library/inspector,
                   cost planner & pricing, 3D floor/room view, geometry helpers,
                   plan realtime hook
    pages/         landing, auth, dashboard, editor, floor plans, My Models
    lib/           API client, formatting, model validation, realtime socket singleton
  .env.example
docs/
  screenshots/     curated README screenshots captured from demo data
.github/
  workflows/       ci.yml (ephemeral MongoDB, build, and the unified E2E suite)
tests/             unified runner (run-e2e.cjs), feature E2E specs (including
                   catalog-e2e.cjs), production smoke, support helpers, and legacy
                   API/browser suites (legacy screenshots and *.last-run.json written
                   here are gitignored)
.gitignore
README.md
```

## Security Notes

- Passwords are hashed with bcrypt; sessions use httpOnly cookies.
- CSRF protection is applied to every mutating API route, including uploads (verified
  before multipart parsing).
- Unauthenticated auth endpoints are rate limited in memory: sign-in is capped at 10
  attempts per account + client address and 100 attempts per client address per 15 minutes,
  registration at 100 accounts per client address per hour, and model uploads at 20 per
  account per minute (before multipart parsing). Responses include `429`, `RATE_LIMITED`
  and `Retry-After`. Buckets are per API process and keyed from `req.ip`; multi-instance
  deployments should add shared rate limiting, and behind reverse proxies set
  `TRUST_PROXY` to the number of trusted proxy hops (usually `1`) so `req.ip` reflects the
  client address. Do not enable it when the API is directly exposed, because clients could
  spoof forwarding headers.
- API responses send `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` and
  `Referrer-Policy: no-referrer` and omit `X-Powered-By`. Deployments must terminate HTTPS
  and add HSTS and a Content-Security-Policy at the edge/frontend host.
- Logout clears the session and CSRF cookies; session JWTs are stateless and remain valid
  until their configured expiry (`JWT_EXPIRES_IN`) if a token is stolen, so keep the
  expiry short and protect the httpOnly cookie in transit.
- Model magic bytes and structure are validated server-side; oversized uploads are
  rejected by Multer limits before being stored.
- Stored files live outside any public/static directory and are only served through the
  owner-scoped file endpoint, with `X-Content-Type-Options: nosniff` set globally.
- Storage and database failures return generic messages without filesystem paths, stack
  traces, or storage keys.
- Collaboration access is re-verified server-side on every REST route and Socket.IO join
  from the session identity; client-supplied roles, owner IDs, estimates, or member IDs are
  never trusted. Non-members get non-disclosing 404/`ACCESS_DENIED` responses; non-owner
  member directories omit emails, invitations, activity, and limits; realtime broadcasts
  exclude emails, password hashes, session tokens, and CSRF tokens.
- Socket.IO handshakes authenticate only the httpOnly session cookie and enforce
  `CLIENT_ORIGIN`; expired sessions are terminated. Collaboration mutations and socket
  events are rate-limited, invitation payloads reject unknown fields, and pending
  invitations expire automatically.
- Revision-checked saves (`expectedRevision`) reject stale writes with `409` instead of
  overwriting newer data, and deletion/invitation cleanup removes pending invitations for a
  deleted plan.
- Version history applies the same session-derived role checks and CSRF protection on every
  route, scopes version reads/writes/deletes to the owning floor plan, rejects stale
  restores with `409` rather than overwriting newer edits, validates snapshots with the same
  server-side floor-plan validator before restore, ignores client-supplied actor/role data,
  and omits snapshot `state`, fingerprints, model storage keys, and private user data from
  list responses and broadcasts.
- Never commit `.env` files or the `backend/storage/` directory.
