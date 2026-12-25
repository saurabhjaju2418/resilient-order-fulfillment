# CI/CD + Docker + Kubernetes — step-by-step deploy guide (plain English, zero spend)

**Resilient Order Fulfillment** — Java 21 / Spring Boot API (`/api/v1/orders`), PostgreSQL,
liquid-glass console on Cloudflare Pages, API on Render free tier.
Nothing in this guide costs money. Do not add a card or upgrade any plan.

## The whole flow in one picture (words)

```text
You push code to GitHub main
  -> CI (GitHub Actions) builds + tests + docker-builds + validates YAML
  -> Cloudflare Pages auto-deploys the glass console (frontend/)
  -> Render auto-deploys the API from the Dockerfile
  -> API talks to Render Postgres (shared beacon-db, own schema - see step 5)
Locally the same image runs with Docker Compose, or on kind/minikube
with the k8s/ manifests. Same jar, same health endpoint, everywhere.
```

Key files: `Dockerfile` (multi-stage, non-root, healthcheck),
`docker-compose.yml` (local), `k8s/` (Kubernetes), `render.yaml` (Render),
`docs/github-actions-ci.yml` (CI workflow, ready to paste — step 4).

---

## Step 1 — Run locally with Docker (5 minutes)

You need Docker Desktop (or Docker Engine + Compose plugin). Then:

```bash
git clone https://github.com/saurabhjaju2418/resilient-order-fulfillment.git
cd resilient-order-fulfillment
docker compose up --build
```

Wait until both containers say healthy (`docker compose ps`). Then verify:

```bash
curl http://localhost:8080/actuator/health        # expect {"status":"UP"}
curl http://localhost:8080/api/v1/orders             # expect a JSON list
```

Open the console: serve `frontend/` with any static server, e.g.
`python3 -m http.server 5173 --directory frontend`, then open
`http://localhost:5173` and connect it to `http://localhost:8080`
(sample mode works without the backend too).

Stop with `docker compose down` (add `-v` only if you also want to delete
the local database volume). The passwords in `docker-compose.yml` are
local-only defaults — never reuse them anywhere real.
Note: `compose.yaml` and `docker-compose.yml` are identical copies (Compose
reads either name); edit both together if you change local settings.

## Step 2 — The Docker image, explained

- **Stage 1 (build):** Maven + JDK 21 compiles the jar. Build tools never
  reach the final image.
- **Stage 2 (run):** small JRE 21 image, runs as non-root user `10001`,
  read-only filesystem friendly, `HEALTHCHECK` calls `/actuator/health`
  (so Docker/Render/Kubernetes all judge health the same way).
- Build it alone any time: `docker build -t resilient-order-fulfillment:local .`

## Step 3 — Run locally on Kubernetes (kind or minikube, free)

You need `kubectl` plus kind **or** minikube (both free, run on your laptop).

```bash
# kind:
kind create cluster --name fulfillment
docker build -t resilient-order-fulfillment:local .
kind load docker-image resilient-order-fulfillment:local --name fulfillment
# minikube alternative:
#   minikube start && minikube image load resilient-order-fulfillment:local

# Create the namespace + the real secret FIRST (never commit a real secret;
# k8s/secret.example.yaml is only an example and is not auto-applied):
kubectl apply -f k8s/namespace.yaml
kubectl -n resilient-order-fulfillment create secret generic resilient-order-fulfillment-secret \
  --from-literal=DATABASE_PASSWORD='<choose-a-local-password>'

# Apply config, local Postgres, API deployment, service, ingress:
kubectl apply -k k8s/
kubectl -n resilient-order-fulfillment rollout status deployment/resilient-order-fulfillment
kubectl -n resilient-order-fulfillment get pods,svc,ingress
```

Reach the API (no ingress controller needed):

```bash
kubectl -n resilient-order-fulfillment port-forward svc/resilient-order-fulfillment 8080:80
curl http://localhost:8080/actuator/health
curl http://localhost:8080/api/v1/orders
```

What each manifest does: `namespace.yaml` (isolated box),
`configmap.yaml` (non-secret settings), `secret.example.yaml` (template),
`postgres.yaml` (local-only DB + 1Gi volume), `deployment.yaml` (2 replicas,
rolling update with `maxUnavailable: 0`, startup/readiness/liveness probes,
CPU/memory requests+limits, non-root, read-only root filesystem),
`service.yaml` (stable in-cluster address), `ingress.yaml` (optional host
`fulfillment.local`; needs the nginx ingress add-on), `kustomization.yaml`
(one-command apply list).

Probes in plain words: **startup** = "give me time to boot (Flyway etc.)";
**readiness** = "may I receive traffic?" (DB down → no traffic, no restart);
**liveness** = "am I stuck?" (only then Kubernetes restarts the pod).

Update + rollback on Kubernetes:

```bash
docker build -t resilient-order-fulfillment:local . && kind load docker-image resilient-order-fulfillment:local --name fulfillment
kubectl -n resilient-order-fulfillment rollout restart deployment/resilient-order-fulfillment
kubectl -n resilient-order-fulfillment rollout status deployment/resilient-order-fulfillment
kubectl -n resilient-order-fulfillment rollout undo deployment/resilient-order-fulfillment   # rollback
```

Clean up: `kind delete cluster --name fulfillment` (or `minikube delete`).

## Step 4 — CI on GitHub Actions (activate/update, one-time browser step)

The Muse GitHub App cannot push files under `.github/workflows/`, so the
workflow lives ready-made at `docs/github-actions-ci.yml`. A `ci.yml`
already exists on GitHub; this version adds Docker + YAML validation.
To activate the new version:

1. Open the repo on GitHub → `.github/workflows/ci.yml` → pencil (Edit).
2. Select all, delete, paste the full contents of `docs/github-actions-ci.yml`.
3. Commit to `main`. Open the **Actions** tab and watch it go green.

CI then runs on every push/PR: backend tests (`mvn -B test`),
frontend smoke check, YAML validation, `kubectl kustomize k8s/` render,
`docker build`, and a check that the image does not run as root.
Public-repo standard runners are free — zero spend.

## Step 5 — Live deploy: Cloudflare Pages (console) + Render (API + DB)

**Console (already live):** https://resilient-order-fulfillment.pages.dev
Cloudflare Pages is connected to this GitHub repo and auto-deploys
`frontend/` on every push to `main` (no build command, output = `frontend`).
If it ever needs re-creating: Cloudflare dashboard → Workers & Pages →
Create → Pages → Connect to Git → this repo (add the repo to the Cloudflare
GitHub App first if it is not listed) → root/output `frontend` → Deploy.

**API (Render free tier):** Render builds the same `Dockerfile`.
`render.yaml` describes a free Docker web service. Database note (important,
zero-spend): Render's free tier allows very few free Postgres databases, so
this API shares the existing free **beacon-db** database and keeps its tables
in its **own schema** (`fulfillment`), separate from Beacon and the other
projects. One-time setup in the beacon-db SQL console / psql:

```sql
CREATE SCHEMA IF NOT EXISTS fulfillment;
```

Then on the Render service set environment variables (dashboard → service →
Environment; values come from the beacon-db page, never commit them):

```text
DATABASE_URL=jdbc:postgresql://<beacon-db-host>:5432/<beacon-db-name>?currentSchema=fulfillment
DATABASE_USER=<beacon-db user>
DATABASE_PASSWORD=<beacon-db password>
CORS_ALLOWED_ORIGINS=https://resilient-order-fulfillment.pages.dev,http://localhost:*
```

Use the **JDBC form with `currentSchema`** exactly as above: the app also
accepts Render's `postgres://...` connection string, but that form drops the
schema parameter, so tables would land in the wrong schema. Flyway creates
this project's tables inside `fulfillment` on first boot; other projects'
schemas are untouched. If `render.yaml`'s own free database block is still
present when using the Blueprint, remove/ignore that database and set the
env vars above manually instead — do not create a second paid/free DB.

Free-tier truth: the API sleeps when idle, so the first request can take
30–120 seconds (the console shows sample mode / "backend waking" meanwhile),
and free Postgres can expire/suspend per Render policy — demo data is
disposable, never store anything real in it.

## Step 6 — Verify live (checklist)

- [ ] CI green on GitHub Actions for the latest `main` commit.
- [ ] Console opens: https://resilient-order-fulfillment.pages.dev returns 200, glass UI loads on phone.
- [ ] API health: `curl https://<render-service>.onrender.com/actuator/health`
      → `{"status":"UP"}` (allow ~2 min for free-tier wake-up).
- [ ] API list: `curl https://<render-service>.onrender.com/api/v1/orders` → JSON.
- [ ] Console connected to the Render API URL leaves sample mode; create +
      act on one item; viewer role buttons are disabled with reasons.
- [ ] Language picker (English default), Glass/Dark/System/Day themes work.
- [ ] No secrets in git: `git grep -i password` shows only placeholders /
      local-dev defaults / env-var names.

## 7. Rollback

- **Kubernetes:** `kubectl -n resilient-order-fulfillment rollout undo deployment/resilient-order-fulfillment`
  returns to the previous image. Check with `kubectl rollout history`.
  Because `maxUnavailable: 0`, users keep a working pod during both the
  update and the rollback.
- **Render:** dashboard → service → **Deploys** → pick the last good deploy →
  **Rollback** (free tier keeps deploy history). Or revert the Git commit and
  push; Render auto-deploys `main`.
- **Cloudflare Pages:** dashboard → project → **Deployments** → last good
  deployment → **Rollback to this deployment**. Or revert the commit.
- **Database:** Flyway migrations are forward-only. Never edit a migration
  that already ran; add a new `V2__...sql` that fixes forward. Rolling back
  code is safe only if the old code still understands the new schema —
  prefer additive changes (new column/table) over destructive ones.

## Rules that never change

- Zero spend: free tiers only, no card, no upgrades, no paid registry/cluster.
- No real secret in git, ever — env vars / Kubernetes Secrets only.
- Same image everywhere (local, kind/minikube, Render); health is always
  `/actuator/health`; API paths stay under `/api/v1`.
- Honest status: "live" means the checklist above passed, not just deployed.
