# API v1 contract

Base: `/api/v1`. All bodies JSON. Every response carries `X-Correlation-Id`.
Errors are always `{ "code": "...", "message": "...", "fix": "..." }`.

## Roles (demo RBAC)

- Reads (`GET`) are open.
- Changes (`POST`) need header `X-Role: operator`.
  - Missing role → `401 ROLE_REQUIRED`.
  - `X-Role: viewer` (or anything else) → `403 VIEWER_READ_ONLY`, with a fix
    message. The console shows disabled buttons with this reason instead of
    letting a viewer hit a raw 403.
- This header is a demo role switch, not authentication. Production auth is
  out of scope until a later phase.

## POST /api/v1/orders

Headers: `Idempotency-Key` (required, ≤128 chars), `X-Role: operator`.

```json
{ "externalRef": "WEB-1001", "customerRef": "customer-demo",
  "lines": [ { "sku": "SKU-RED-01", "quantity": 2 } ] }
```

- First create → `201`, `Idempotent-Replay: false`, order in `RECEIVED`.
- Same key + same payload → `200`, `Idempotent-Replay: true`, the original
  order. No new order, no new outbox event.
- Same key + different payload → `409 IDEMPOTENCY_KEY_REUSED`.
- Missing key → `400 IDEMPOTENCY_KEY_REQUIRED`.
- `externalRef` already used under a different key → `409 EXTERNAL_REF_EXISTS`.
- Invalid fields → `400 VALIDATION_FAILED` naming each field.

Order, lines, idempotency record and the `ORDER_CREATED` outbox event commit
in one transaction.

## GET /api/v1/orders · GET /api/v1/orders/{id}

Order view: `id, externalRef, customerRef, status, allowedNext, version,
createdAt, updatedAt, lines[{sku, quantity, reservedQuantity}]`.
Unknown id → `404 ORDER_NOT_FOUND`.

## POST /api/v1/orders/{id}/transitions

```json
{ "status": "RESERVED", "expectedVersion": 0 }
```

`expectedVersion` is optional; if present and stale → `409 VERSION_CONFLICT`
(reload and retry). Lifecycle graph:

```text
RECEIVED -> RESERVED -> PICKING -> SHIPPED -> DELIVERED
   |           |           |
   +-----------+-----------+----> CANCELLED
```

- Illegal jump → `409 ILLEGAL_TRANSITION`; `fix` lists allowed next statuses.
  No outbox event is written for a refused transition.
- `RESERVED` sets each line's `reservedQuantity = quantity`.
- `CANCELLED` releases reservations (`reservedQuantity = 0`).
- Success writes `ORDER_STATUS_CHANGED {from,to}` to the outbox in the same
  transaction and returns the updated order (version incremented).

## GET /api/v1/orders/{id}/events

Outbox events oldest first: `id, aggregateId, eventType, payload (JSON text),
createdAt, publishedAt` (`publishedAt` stays null until the Phase C relay).

## Ops

- `GET /actuator/health` — health (details hidden).
- `GET /swagger-ui.html`, `GET /v3/api-docs` — OpenAPI (springdoc).
- CORS: `CORS_ALLOWED_ORIGINS` env, comma-separated origin patterns.
  Default `http://localhost:*,https://*.pages.dev`. Lock this to the exact
  Pages origin in production.
