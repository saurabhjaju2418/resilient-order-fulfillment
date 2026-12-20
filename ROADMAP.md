# Roadmap - Resilient Order Fulfillment

**Status: Building (Raw MVP -> v1.0)** - refreshed 2026-12-20, replacing the earlier ROADMAP.md in one grouped commit
with Saurabh's approval; phases kept, Phase 1 prototype scaffold added.

## In plain English
An order moves step by step: received, reserved, picking, shipped, delivered -
or cancelled early. This project makes every step explicit, safe to retry
(sending the same request twice never creates two orders), and recorded, so
nothing is lost or silently duplicated when something fails.

## Where it is today (honest, from the local clone)
- Java 21 / Spring Boot, PostgreSQL + Flyway, Docker Compose, Actuator.
- `POST /api/orders` requires an `Idempotency-Key`: replaying the identical
  request returns the original order; reusing the key for a different payload
  conflicts. Key + request hash + order + lines + first outbox event commit in
  one transaction.
- `POST /api/orders/{id}/transitions` validates the lifecycle graph
  (RECEIVED -> RESERVED -> PICKING -> SHIPPED -> DELIVERED, CANCELLED from
  RECEIVED/RESERVED/PICKING) and writes an outbox event in the same transaction.
- `@Version` optimistic concurrency. No dispatcher/broker yet - outbox rows are
  durable records a future publisher can deliver at least once.
- Boundaries: no auth, tenant isolation, payment, inventory accounting, shipping
  providers, webhook signing, retries or reconciliation yet.
- Note: some Java files in the clone have literal backslashes in their filenames
  (Windows-style paths). Fix paths before the next build; do not claim CI green
  until that is verified.

## Phase 1 - Prototype scaffold (this folder)
- [x] `phase1/index.html`: working dummy demo, no backend, no network.
  Create an order with an idempotency key, replay the same request (same order
  returned), reuse the key with a changed payload (conflict explained), move the
  order through its lifecycle, cancel where allowed, watch outbox events appear.
- [ ] Saurabh tries the demo and confirms the retry/conflict story is clear.
- [ ] Fix backslash filenames; verify `docker compose up --build` + tests locally.
- Acceptance: a visitor can explain idempotency + outbox in plain words after
  2 minutes with the demo.

## Phase 2 - Core platform
- [ ] Decide Java/Spring upgrade (existing roadmap targets Java 25 LTS + Spring
  Boot 4.2 - verify those versions are real/current before committing to them).
- [ ] Modular monolith with clean service boundaries + outbox relay (dispatcher,
  retries, dead-letter handling).
- [ ] Auth/RBAC, OpenAPI contract, order-tracking UI reusing the Phase 1 flow;
  full i18n string coverage; Day/System/Dark themes.
- [ ] Unit + Testcontainers integration tests; CI green.

## Phase 3 - Event-driven split + failure drills
- [ ] Split order / inventory / payment-mock / shipping services; Kafka saga
  with idempotent consumers + dead-letter handling; Redis idempotency store.
- [ ] Resilience4j (circuit breaker / retry / bulkhead / timeout).
- [ ] Failure drills: kill payment service, duplicate events, partial outage -
  dashboards proving recovery.

## Phase 4 - Ship v1.0
- [ ] Performance test report (real measured numbers only).
- [ ] "Worst day" demo script + GIF; seeded demo data.
- [ ] Tag v1.0; portfolio card updated with shipped features only.

## Deployment note (needs Saurabh's decision)
Existing roadmap says frontend -> Netlify, backend -> Render. Netlify credits
were exhausted on 2026-12-18 (deploys paused) and Saurabh approved a Cloudflare
link-swap instead of upgrading, zero-spend. Proposal: frontend -> Cloudflare
Pages (free), backend -> Render free tier + PostgreSQL, CORS locked to the
frontend origin, honest "first load may take ~30-60s" note. Confirm before
writing deploy config into the repo.

## Standing rules that apply to every phase
- **Plain English first** in README/docs; technical detail second.
- **No language barrier:** mother-tongue picker, English default, never auto-switch
  from device locale. Phase 1 demo ships English/Hindi/Arabic (RTL) for the shell;
  full string coverage is a Phase 2 task, tracked openly.
- **Themes:** Day (current, preserved) / System / Dark.
- **UX:** primary button in a consistent place; labels above fields; errors explain
  the fix; scroll preserved on back; progress shown in multi-step flows; selected
  state never by colour alone; destructive actions separated from save/continue;
  empty states guide the next step; disabled buttons say why; readable line lengths.
- **UI:** no decorative gradients/glows (neutral `#f4f5f8`/white, one dark accent);
  Lucide-style line icons only, no emoji icons; no cards inside cards; no looping
  animations (150-250ms ease-out on user action only).
- **Zero spend:** free tiers only; any spend needs Saurabh's explicit approval first.
- **Honest status:** Raw / Building / Shipped / Live mean exactly that. Checkboxes
  move only for merged, tested, demoable work.
- **Approval gate:** this scaffold is local only. Nothing is pushed or published
  until Saurabh approves; group everything that fits into one approval / one commit
  with an informative message.
