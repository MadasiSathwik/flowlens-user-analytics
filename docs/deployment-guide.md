# FlowLens Production Deployment Guide (GitHub + MongoDB Atlas + Render + Vercel)

This guide matches the exact monorepo configuration in `package.json`, `render.yaml`, `vercel.json`, and `.nvmrc`.

---

## Step 1: Verify and Push to a Clean Public GitHub Repository

1. Initialize Git locally (if not already initialized) and verify no `.env`, `node_modules`, or logs are staged:
   ```bash
   git init
   git status
   ```
   Confirm `.env`, `server/.env`, `client/.env`, `node_modules/`, `server/dist/`, `client/dist/`, and `*.log` do **not** appear in `git status`.
2. Create an initial commit and push to a new public GitHub repository:
   ```bash
   git add .
   git commit -m "Initial commit: FlowLens user behavior analytics platform"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

---

## Step 2: Provision MongoDB Atlas (Database)

1. Log in to [MongoDB Atlas](https://cloud.mongodb.com/) and create a free **M0** cluster.
2. Under **Database Access**, create a database user (e.g., `flowlens_app`) with **Read and write to any database** (or `readWrite` on database `flowlens`) and generate a strong password (avoid unescaped `@`, `:`, `/`, `?`, `#` characters in the password, or URL-encode them).
3. Under **Network Access**, add `0.0.0.0/0` (required for Render free/dynamic outbound IPs) or your Render service's static outbound IP range.
4. Click **Connect -> Drivers** and copy your SRV connection string, adding the `flowlens` database name before query params:
   ```text
   mongodb+srv://<username>:<password>@<cluster-host>/flowlens?retryWrites=true&w=majority
   ```
   **Never commit this URI to GitHub.** Store it only in Render's Environment settings.

---

## Step 3: Deploy Backend API on Render

1. Log in to [Render](https://dashboard.render.com/) -> **New + -> Blueprint** (or **Web Service**) connected to your GitHub repo.
2. Render automatically reads `render.yaml` (or configure manually):
   - **Runtime:** `Node` (`NODE_VERSION=20.18.0`)
   - **Root Directory:** `.` (repository root)
   - **Build Command:** `npm ci --include=dev && npm run build --workspace=server`
   - **Start Command:** `npm run start --workspace=server`
   - **Health Check Path:** `/api/health`
3. Set Environment Variables on Render:
   - `NODE_VERSION` = `20.18.0`
   - `NODE_ENV` = `production`
   - `MONGODB_URI` = `<your-mongodb-atlas-uri>`
   - `CORS_ORIGINS` = `http://localhost:5173` (temporarily — update right after Vercel deployment!)
   - `TRACKER_ALLOW_ALL_ORIGINS` = `false`
   - `LOG_LEVEL` = `info`
4. Deploy and verify `https://<your-render-service>.onrender.com/api/health` returns `200 OK` with `"database":"connected"`.

---

## Step 4: Deploy Frontend Dashboard & Storefront on Vercel

1. Log in to [Vercel](https://vercel.com/) -> **Add New -> Project** -> import your GitHub repo.
2. Keep **Root Directory** as `.` (repository root). Root `vercel.json` automatically configures:
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build --workspace=client`
   - **Output Directory:** `client/dist`
   - **SPA Rewrites:** `/(.*) -> /index.html`
3. Add Environment Variable in Vercel (for Production and Preview):
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com` (no trailing slash)
4. Click **Deploy** and note your live Vercel domain, e.g. `https://flowlens-demo.vercel.app`.

---

## Step 5: Lock Down Restrictive CORS on Render

1. Return to Render -> your `flowlens-api` service -> **Environment**.
2. Update `CORS_ORIGINS` to your exact Vercel origin (no trailing slash):
   ```text
   https://flowlens-demo.vercel.app
   ```
   (If you also want Vercel preview URLs or local dev allowed temporarily, separate multiple exact origins with commas — keep `TRACKER_ALLOW_ALL_ORIGINS=false` for the hosted demo.)
3. Save & allow Render to redeploy.

---

## Step 6: Post-Deployment Verification Checklist

1. Open `https://<your-vercel-domain>/store` in an incognito browser tab.
2. Verify `/tracker.js` loads from Render (`200 OK`) in DevTools Network.
3. Click **Explore Collection**, filter by **Ceramics**, open **Ridge Ceramic Pour-Over**, click **Add to Bag**, refresh the page (`F5`), and increment cart quantity.
4. Open `https://<your-vercel-domain>/`, `/sessions`, `/sessions/<id>`, `/heatmaps`, and `/integration` directly and refresh (`F5`) on each route to confirm SPA rewrites work cleanly.
5. Confirm `POST /api/events` succeeds (`201`) from Vercel origin and verify an unauthorized origin (`curl -H "Origin: https://evil.example" https://<render-url>/api/sessions`) returns `403 CORS_FORBIDDEN`.
6. Once verified, update `README.md` with your live URLs and commit/push.

