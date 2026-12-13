# Roadmap — Resilient Order Fulfillment

**Status: 🔨 Building (Raw MVP → v1.0)** · Build order and phases below. One project at a time; this repo is built after the previous project ships v1.0, in portfolio order.

## Where it is today (honest)
Raw MVP: guarded order lifecycle, idempotent creation, transactional outbox records (Java 21 / Spring Boot 3.4.2, PostgreSQL). Single service, no Kafka, no UI yet.

## Target stack (project-specific)
- **Apache Kafka** event-driven services (order, inventory, payment-mock, shipping)
- Transactional **outbox + idempotency keys**, **saga orchestration**
- **Resilience4j** (circuit breaker / retry / bulkhead / timeout), Redis idempotency store
- Testcontainers + failure-injection tests; React order-tracking UI

## Shared platform baseline (latest stable, verified Dec 2026)
- **Java 25 LTS** (virtual threads) + **Spring Boot 4.2** + Spring Security (OIDC/JWT)
- **PostgreSQL + Flyway**, Redis/Kafka only where the design needs them
- **OpenTelemetry + Micrometer/Prometheus + Grafana**, structured JSON logs
- **React 19 + TypeScript + Vite + Tailwind CSS** dashboard
- Docker Compose one-command demo; Kubernetes + Helm manifests
- GitHub Actions CI: build, unit + Testcontainers integration tests, ArchUnit, CodeQL, Dependabot, SBOM
- OpenAPI contract-first APIs

## Definition of Done (every phase)
- [ ] Clones and runs with one command (`docker compose up`)
- [ ] CI green (build + tests), no critical Dependabot alerts
- [ ] Seeded demo data + screenshots/GIF in README
- [ ] Roadmap checkboxes ticked only for merged, tested work
- [ ] Portfolio card updated with real shipped features only

> Status labels are honest: **Raw MVP** = early API scaffold, not production. Nothing is claimed shipped until it is merged, tested and demoable.

## Phases
### Phase 1 — Core platform
- [ ] Upgrade Java 21 → 25 LTS, Spring Boot 3.4.2 → 4.2
- [ ] Modular monolith with clean service boundaries + outbox relay
- [ ] Auth/RBAC, OpenAPI, React order-tracking UI
- [ ] Tests: unit + Testcontainers; CI green

### Phase 2 — Event-driven split
- [ ] Split order/inventory/payment/shipping services
- [ ] Kafka saga with idempotent consumers + dead-letter handling
- [ ] Redis idempotency/rate-limit store

### Phase 3 — Failure drills
- [ ] Kill payment service, duplicate events, partial outage scenarios
- [ ] Resilience4j policies + dashboards proving recovery

### Phase 4 — Ship v1.0
- [ ] Performance test report (real measured numbers only)
- [ ] 'Worst day' demo script + GIF
- [ ] Tag v1.0 release, update portfolio card to Shipped

## Deployment (decided 2026-12-13)
- **Frontend → Netlify**: React dashboard, auto-deploy from GitHub `main`, `netlify.toml` in repo, public demo link added here once live.
- **Backend → Render**: Spring Boot Docker web service + PostgreSQL via `render.yaml` blueprint, health-check endpoint, env vars documented in README.
- CORS locked to the Netlify origin via environment variable.
- Honest note: free-tier backend sleeps when idle — first load may take ~30–60s. Seeded demo data so visitors can explore immediately after wake-up.
- Deploy order follows build order: this project deploys when its Phase 1 ships, one by one.

---
*Maintained by Saurabh Jaju. Roadmap first, then build phase by phase — checkboxes move only when code is merged and CI is green.*
