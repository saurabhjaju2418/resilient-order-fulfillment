# Deploy — exact steps (zero spend)

Status (2026-12-25): **glass console live** at
https://resilient-order-fulfillment.pages.dev (Cloudflare Pages, sample mode
by default, auto-deploys on push to `main`); CI workflow is on GitHub.
**Backend not verified live** — the Render steps below remain. Nothing here
costs money; do not add a card or upgrade any plan.

## 1. CI workflow (one-time, browser)

Done: `.github/workflows/ci.yml` is on GitHub (added via the web UI, since
the Muse GitHub App cannot push workflow files). Every push to `main` runs
backend tests + frontend syntax check.

## 2. Backend on Render (free)

1. render.com → sign in with GitHub → **New → Blueprint**.
2. Select repo `saurabhjaju2418/resilient-order-fulfillment`. Render reads
   `render.yaml` (Docker web service `resilient-order-fulfillment-api` +
   free Postgres `fulfillment-db`).
3. Confirm plan = **Free** for both. Apply.
4. Wait for deploy, open `https://resilient-order-fulfillment-api.onrender.com/actuator/health`
   (exact subdomain is shown in the Render dashboard) → expect `{"status":"UP"}`.
5. Smoke test create + replay with the curl example in README (swap host).

Free-tier truth: the service sleeps when idle (first request can take
30–120s — the console shows "backend waking" and sample data meanwhile),
and free Postgres expires/suspends per Render's current policy. Export data
before expiry if it ever holds anything real; demo data is disposable.

## 3. Frontend on Cloudflare Pages (free) — done, live

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git**.
2. If the repo is not listed, open **GitHub App settings** for Cloudflare and
   add `resilient-order-fulfillment` to the selected repositories first
   (this is the step that blocked earlier projects).
3. Select the repo. Settings: **Root directory** `frontend`,
   **Build command** *(leave empty)*, **Build output directory** `.`
4. Deploy. You get `https://<project>.pages.dev`.
5. Open the Pages URL → API panel → paste the Render backend URL →
   **Connect**. Banner should switch from sample to live. Create an order,
   replay it, run the three drills.
6. Optional hardening: on Render set `CORS_ALLOWED_ORIGINS` to the exact
   Pages origin, e.g. `https://resilient-order-fulfillment.pages.dev`.

## 4. Verify live (loop test, live pass)

- Phone: open Pages URL, create order, replay, transition to DELIVERED,
  cancel a second order (two taps), switch language to العربية (RTL),
  switch themes Glass/Dark/System/Day, switch role to Viewer and confirm
  buttons are disabled with reasons.
- Confirm the live bundle is the new one (hard-refresh; check the
  "Phase A+B" footer text).
- Only then update README/ROADMAP from Building (live demo, sample mode) to
  fully Live for Phase B. Until the backend + phone test pass, the honest
  label stays Building with a live sample-mode demo.
