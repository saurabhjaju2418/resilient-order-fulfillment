# Roadmap — Resilient Order Fulfillment

Honest labels only: a box is ticked when the work is merged **and** tested.
**Current label: Building (Phase A+B; glass console live on Pages in sample mode, backend not verified live, phone tap test pending).**

## Phase A — Foundation fix
- [x] Backslash filenames replaced by correct `src/main/java/...` paths
      (old backslash-named files still need deletion on GitHub — snapshot
      pushes cannot delete; see docs/LOOP-TEST-2026-12-25.md)
- [x] API versioned at `/api/v1` (create/list/get/transitions/events)
- [x] Tests: idempotency replay, key-reuse conflict, missing key,
      duplicate externalRef, lifecycle happy path, illegal transition,
      cancel rules, stale version, viewer/operator roles, validation,
      outbox row per change (same transaction)
- [x] CI workflow prepared (`.github/workflows/ci.yml`) — may need one
      browser paste if the GitHub App cannot push workflow files
- [ ] `docker compose up --build` verified on a machine with Docker
      (build environment had no Docker; tests run on H2/PostgreSQL mode)
- [ ] CI badge green on GitHub (workflow is on GitHub; green run not claimed here)

## Phase B — Glass console + core complete
- [x] Liquid-glass console (`frontend/`): order list, create + replay,
      timeline, allowed-only transitions, two-tap cancel separate,
      outbox proof panel, failure drills (duplicate / illegal / stale)
- [x] Sample mode (full in-browser engine, clearly labelled) + live mode
- [x] i18n: English default, हिन्दी, العربية RTL, Español — full strings
- [x] Themes: Glass / Dark / System / Day
- [x] Roles: viewer read-only with disabled-button reasons, operator acts
- [x] OpenAPI docs (springdoc `/swagger-ui.html`) + docs/API.md
- [x] Deploy configs: `frontend/wrangler.toml`, `render.yaml`, docs/DEPLOY.md
- [x] Cloudflare Pages live deploy — https://resilient-order-fulfillment.pages.dev (verified 2026-12-25, sample mode default, auto-deploys on push)
- [ ] Render backend live deploy verified (health + create/replay smoke test)
- [x] Plain-English Help / how-it-works in README + console (i18n en/hi/ar/es)
- [ ] Phone tap test on the live URL

## Phase C — Event-driven resilience
- [ ] Outbox relay/dispatcher: polling publisher, retry with backoff,
      dead-letter table + UI view/replay
- [ ] Inventory reservation + payment-mock saga with compensation
- [ ] Local Kafka profile (Docker); live webhook relay, honestly labelled
- [ ] Resilience4j circuit breaker/retry/timeout on payment-mock
- [ ] Drills: duplicate event, payment down, relay crash + restart

## Phase D — Ship v1.0
- [ ] Load/perf numbers (measured, published as-is)
- [ ] Seeded demo data, real screenshots, 60-second demo script
- [ ] README/ROADMAP final, portfolio card, tag v1.0
- [ ] LinkedIn post draft (approval before publish, never auto-publish)

## Superseded
- `phase1/index.html` dummy demo — replaced by `frontend/` glass console.
  Kept in history; delete when convenient.
