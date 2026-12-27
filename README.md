<div align="center">

<img src="assets/project-banner.svg" alt="Resilient order fulfillment flow" width="900" />

# Resilient Order Fulfillment

**An order is never lost and never duplicated.**

Java 21 · Spring Boot 3.4.2 · PostgreSQL · Flyway · Docker · Liquid-glass console

**Status: Building — Phase A+B** (foundation + glass console). **Live demo
console:** https://resilient-order-fulfillment.pages.dev (Cloudflare Pages,
verified 2026-12-25; sample mode by default — data runs in your browser).
The backend API is **not verified live** yet and this is not v1.0; see
[ROADMAP.md](ROADMAP.md) for honest phase status.

</div>

## Plain English first

An order walks step by step: **Received → Reserved → Picking → Shipped →
Delivered** (or Cancelled before shipping). Three promises make it resilient:

1. **No duplicates.** Every create request carries an `Idempotency-Key`.
   Send the same request twice — network retry, double tap — and you get the
   *same* order back, never a second one. Reuse the key for a *different*
   order and the API refuses with a clear reason.
2. **No illegal jumps.** The lifecycle is an explicit graph. `RECEIVED →
   SHIPPED` is refused; the error tells you which steps *are* allowed.
   Shipped or finished orders cannot be cancelled.
3. **Every step leaves proof.** Each change writes an **outbox event** in the
   same database transaction as the order change itself — so the record of
   "what happened" can never drift from the order's actual state. A future
   relay (Phase C) will publish these events at least once.

## Help — how it works (plain English, no tech background needed)

### What is this for?

Online shops sometimes create the same order twice — a double tap, a slow
network, an automatic retry. This app shows how to stop that: one order stays
one order, it moves step by step to delivery, and every step leaves proof.

### Who uses it?

A shop or warehouse **operator** moves orders forward. A **viewer** can only
watch (buttons are disabled, with the reason shown). Customers never touch
this screen — it is the back-office control panel. Trying the live demo is
safe: sample data runs only in your browser and touches no real shop.

### Use it step by step

1. Open the [live demo](https://resilient-order-fulfillment.pages.dev) and tap
   **Create order**. A new order appears as `RECEIVED`.
2. Tap **Replay same request**. The same order comes back — no duplicate is
   created. That is the main trick.
3. Open the order and tap the next-step button: `RESERVED`, then `PICKING`,
   `SHIPPED`, `DELIVERED`. Only allowed steps are shown.
4. Try the three **Failure drills**. The app refuses bad moves and explains
   why in plain words.
5. To cancel, use the separate **Cancel** area (two taps) — only before
   shipping. Language (English default / हिन्दी / العربية RTL / Español),
   theme (Glass / Dark / System / Day), gem accent (Default + Sapphire, Emerald,
   Rubellite, Topaz, Amethyst, Aquamarine, Peridot, Tourmaline, Onyx, Diamond —
   the same gem pack as VaultFind) and role are at the top.

### Example scenario

Asha orders 2 red items. Her phone retries and sends the order twice, but
only one order exists. The warehouse reserves stock, picks, ships and
delivers. If someone tries to jump straight from `RECEIVED` to `SHIPPED`,
the app says no and lists the allowed next step. If two people update the
same order at once, the stale update is refused with a "reload and retry"
fix instead of silently overwriting.

### What happens in the background (simple words)

Each create carries a unique key (`Idempotency-Key`), like a ticket number.
The system remembers the key, so a repeat returns the first order instead of
making a second one; the same key with a *different* order is refused. A
fixed step map blocks illegal jumps. Every change also writes a proof note
(an **outbox event**) in the same database save as the order change, so the
history can never disagree with the order's actual state.

### `/api/v1` in simple words

`/api/v1` is the address developers use to talk to the backend; **v1 means
version 1**, so future changes will not break older apps that use it. If you
are not a developer, ignore it — the demo's sample mode needs no backend.
The full developer contract is under [API v1](#api-v1) below.

## Glass console

`frontend/` is a dependency-free liquid-glass console (Cloudflare Pages
ready): order list, create with auto-generated Idempotency-Key plus a
"replay same request" button, lifecycle timeline, only-allowed transition
buttons, two-tap cancel kept separate, outbox proof panel, and three
failure drills (duplicate request, illegal jump, stale update).

- **Sample mode:** with no backend connected, the console runs a full
  in-browser engine with the same rules, and says so on screen.
- **Live mode:** paste the backend URL and it talks to the real API.
- **Languages:** English (default), हिन्दी, العربية (RTL), Español —
  mother-tongue picker, never auto-switched from device locale.
- **Themes:** Glass / Dark / System / Day, plus an optional gem accent
  (Default unchanged, or one of 10 gems) saved on the device. **Roles:** Operator vs
  Viewer (read-only, disabled buttons explain why).

## API v1

Base path `/api/v1`. Reads are open for the demo; changes need header
`X-Role: operator` (viewer = 403 with reason, missing role = 401).
This is demo RBAC, not production authentication.

**Safety in simple words:** this public demo needs no password on purpose —
the data is practice data. For real use, set a secret `API_KEY` in the
server environment; from then on, only requests carrying a matching
`X-Api-Key` header can change anything (viewing stays open), and requests
without it get `401` with a plain-English fix hint. With `API_KEY` unset
(the demo default) nothing changes. The server also allows at most 120
requests a minute per client address (`RATE_LIMIT_PER_MINUTE`, `0` disables);
over that it answers `429` with `Retry-After`. Lists are capped:
`GET /api/v1/orders` returns at most 100 orders (same JSON array as before);
use `?page=0&size=20` to page through. Cold start (zero spend): the free
backend sleeps and can take 1–2 minutes to wake — that cannot be removed on
the free tier. The console pings it at page load, shows working labelled
sample data immediately with a waking banner + elapsed timer and skeleton,
retries with backoff for up to 150 seconds, then swaps to live data
automatically; while the tab stays open it pings every 10 minutes so the
backend does not sleep mid-session. Unknown/legacy paths (e.g. `/api/orders`)
answer `404 NOT_FOUND` pointing at `/api/v1/orders`.

| Method | Path | What it does |
|---|---|---|
| POST | `/api/v1/orders` | Create order. `Idempotency-Key` required. First create `201`; replay of same key+payload `200` + `Idempotent-Replay: true`; same key, different payload `409`. |
| GET | `/api/v1/orders` | List orders, newest first. Optional `?page=0&size=20`, size capped at 100. |
| GET | `/api/v1/orders/{id}` | One order, its lines, and `allowedNext` statuses. |
| POST | `/api/v1/orders/{id}/transitions` | Move to an allowed next status. Optional `expectedVersion` for optimistic-concurrency check (`409` if stale). Writes an outbox event in the same transaction. |
| GET | `/api/v1/orders/{id}/events` | Outbox events for the order, oldest first. |
| GET | `/actuator/health` | Health check. |
| GET | `/swagger-ui.html` | OpenAPI docs (springdoc). |

Every error body is `{code, message, fix}` — what happened and how to fix it.
Full contract: [docs/API.md](docs/API.md).

```bash
curl -X POST http://localhost:8080/api/v1/orders \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-order-001' \
  -H 'X-Role: operator' \
  -d '{"externalRef":"WEB-1001","customerRef":"customer-demo","lines":[{"sku":"SKU-RED-01","quantity":2}]}'
```

## Run locally

```bash
docker compose up --build        # API on :8080, Postgres on :5432
# console: open frontend/index.html, or serve it:
npx serve frontend               # then connect http://localhost:8080 in the API panel
```

Tests (idempotency replay/conflict, lifecycle + cancel rules, outbox
same-transaction, viewer/operator roles, validation):

```bash
mvn test
```

Tests run on H2 in PostgreSQL mode so they need no Docker; Flyway +
PostgreSQL are exercised by `docker compose`. The CI workflow
(`.github/workflows/ci.yml`) is on GitHub and runs build + tests + a
frontend syntax check on every push; there is no CI badge claim here.
The glass console is live on Cloudflare Pages (sample mode by default);
the Render backend is not verified live yet — see docs/DEPLOY.md.

## Deploy (zero spend)

Frontend → Cloudflare Pages (static, no build step) — **live** at
https://resilient-order-fulfillment.pages.dev and auto-deploys on push to
`main`. Backend → Render free tier + free Postgres via `render.yaml`
(not verified live yet). Exact steps and free-tier caveats:
[docs/DEPLOY.md](docs/DEPLOY.md). Full CI/CD + Docker + Kubernetes
step-by-step guide (local Docker, kind/minikube, Cloudflare/Render,
rollback, verify checklist):
[docs/DEPLOYMENT-CI-CD-DOCKER-K8S.md](docs/DEPLOYMENT-CI-CD-DOCKER-K8S.md)
— manifests in `k8s/`, local stack in `docker-compose.yml`, ready-to-paste
CI workflow in `docs/github-actions-ci.yml`.

## Boundaries (honest)

Single service, demo-level customer references and demo RBAC header.
No payment, inventory accounting, shipping providers, tenant isolation, or
production auth yet. The outbox is durable records only — dispatcher, retry,
dead-letter handling and the Kafka profile are Phase C. Do not treat this as
production software yet.

## License

MIT. See [LICENSE](LICENSE).
