<div align="center">

<img src="assets/project-banner.svg" alt="Resilient order fulfillment flow" width="900" />

# Resilient Order Fulfillment

**An order is never lost and never duplicated.**

Java 21 · Spring Boot 3.4.2 · PostgreSQL · Flyway · Docker · Liquid-glass console

**Status: Building — Phase A+B** (foundation + glass console). Not v1.0 yet;
see [ROADMAP.md](ROADMAP.md) for honest phase status.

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
- **Themes:** Glass / Dark / System / Day. **Roles:** Operator vs
  Viewer (read-only, disabled buttons explain why).

## API v1

Base path `/api/v1`. Reads are open for the demo; changes need header
`X-Role: operator` (viewer = 403 with reason, missing role = 401).
This is demo RBAC, not production authentication.

| Method | Path | What it does |
|---|---|---|
| POST | `/api/v1/orders` | Create order. `Idempotency-Key` required. First create `201`; replay of same key+payload `200` + `Idempotent-Replay: true`; same key, different payload `409`. |
| GET | `/api/v1/orders` | List orders, newest first. |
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
PostgreSQL are exercised by `docker compose`. The CI workflow file is
prepared locally (`.github/workflows/ci.yml`); once it is pasted into
GitHub (see docs/DEPLOY.md — the GitHub App cannot push workflow files),
it runs build + tests + a frontend syntax check on every push. Until
then there is no CI badge and no live deployment.

## Deploy (zero spend)

Frontend → Cloudflare Pages (static, no build step). Backend → Render free
tier + free Postgres via `render.yaml`. Exact browser steps, including the
free-tier cold-start and database-expiry caveats: [docs/DEPLOY.md](docs/DEPLOY.md).

## Boundaries (honest)

Single service, demo-level customer references and demo RBAC header.
No payment, inventory accounting, shipping providers, tenant isolation, or
production auth yet. The outbox is durable records only — dispatcher, retry,
dead-letter handling and the Kafka profile are Phase C. Do not treat this as
production software yet.

## License

MIT. See [LICENSE](LICENSE).
