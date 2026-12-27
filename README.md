# Task Management API — CI/CD Pipeline

A RESTful Task/To-Do List API built with **Node.js + Express**, documented with **OpenAPI 3.0 (Swagger UI)**, tested with Node's built-in test runner, and automated end-to-end with **GitHub Actions → Render**.

---

## Project Overview

Teams and students often juggle tasks without a clean, consistent backend contract. This API provides CRUD operations on tasks (`/api/v1/tasks`) with validation for `status`, `priority`, and `due_date`, structured JSON errors, interactive Swagger documentation, and a fully automated CI/CD pipeline that verifies every change before deploying to production.

---

## Chosen Tools

| Role | Tool | Why |
| --- | --- | --- |
| Backend Runtime | **Node.js 24 + Express 5** | Lightweight REST framework with minimal dependencies |
| Testing | **`node:test` + `node:assert/strict`** | Built directly into Node.js — zero extra test framework bloat |
| API Contract | **OpenAPI 3.0.3 (`openapi.json`) + Swagger UI** | Interactive docs served at `/docs` and raw spec at `/openapi.json` |
| CI/CD Platform | **GitHub Actions** (`.github/workflows/ci-cd.yml`) | Native integration with GitHub branches, pull requests, artifacts, and secrets |
| Deployment Target | **Render** (free Web Service) | Simple HTTPS service with deploy hooks and health-check support |
| Artifact | **`task-api-dist.zip`** | Packaged `dist/` build uploaded by CI and downloaded by the CD gate |

---

## Architecture

### API Architecture

```mermaid
flowchart LR
    Client["Client / Swagger UI / Postman"] --> Routes["Express Routes (/api/v1/tasks)"]
    Routes --> Controller["Task Controller"]
    Controller --> Service["Task Service (validation & business logic)"]
    Service --> Store["Task Store (JSON file or :memory:)"]
```

### CI/CD Pipeline Flow

```mermaid
flowchart LR
    Push["Push to feature/* or main / Manual Trigger"] --> Install["npm ci"]
    Install --> Build["npm run build (syntax check + dist/)"]
    Build --> Test["npm test (unit + integration)"]
    Test -->|Fail| Stop["Pipeline Stops (no deploy)"]
    Test -->|Pass| Artifact["Zip dist/ -> task-api-dist.zip"]
    Artifact --> Gate{"Branch is main\nand push/manual?"}
    Gate -->|No| DoneCI["CI Complete"]
    Gate -->|Yes| Deploy["Trigger Render Deploy Hook"]
    Deploy --> Health["Poll /health for HTTP 200 + commit SHA"]
```

---

## Step-by-Step Pipeline Walkthrough

1. **Trigger**: Pushing to `main` or any `feature/*` branch, opening a pull request to `main`, or clicking **Run workflow** manually starts the pipeline.
2. **Build (`ci` job)**: Installs exact locked dependencies (`npm ci`), runs `npm run build` to syntax-check every file under `src/`, validate `openapi.json`, and assemble `dist/` with `build-info.json`.
3. **Test (`ci` job)**: Runs all unit tests (`tests/unit/taskService.test.js`) and integration tests (`tests/integration/api.test.js`). Any failing test immediately stops the workflow before packaging or deployment.
4. **Artifact (`ci` job)**: Compresses `dist/` into `task-api-dist.zip` and uploads it as the `task-api-dist` GitHub Actions artifact (kept for 7 days).
5. **Gate (`cd` job)**: Runs **only** when `ci` succeeds **and** the run is a `push` or manual `workflow_dispatch` on `main`. Pull requests and `feature/*` branches stop after CI.
6. **Deployment (`cd` job)**: Downloads the verified `task-api-dist` artifact, checks that secrets exist, and triggers Render via `POST $RENDER_DEPLOY_HOOK_URL` (Render Auto-Deploy is disabled so only CI-verified commits deploy).
7. **Verification (`cd` job)**: Polls `RENDER_HEALTH_URL` (up to 5 minutes for free-tier builds/cold starts) until `/health` returns `HTTP 200`, `status: "ok"`, and the matching `commit` SHA.

---

## Folder Structure

```text
.
├── .github/workflows/ci-cd.yml   # GitHub Actions CI/CD workflow
├── scripts/build.js              # Syntax check + dist/ builder
├── src/
│   ├── config.js                 # Environment variable loading
│   ├── errors.js                 # AppError helper (400 / 404)
│   ├── app.js                    # Express app factory & Swagger mount
│   ├── server.js                 # HTTP server startup & shutdown
│   ├── middleware/errorHandler.js
│   ├── routes/taskRoutes.js
│   ├── controllers/taskController.js
│   ├── services/taskService.js   # Business logic & input validation
│   └── store/taskStore.js        # JSON-file / in-memory persistence
├── tests/
│   ├── unit/taskService.test.js
│   └── integration/api.test.js
├── openapi.json                  # OpenAPI 3.0.3 API contract
├── render.yaml                   # Render blueprint (autoDeployTrigger: off)
├── .env.example                  # Environment variable template
└── package.json
```

---

## API Design Choices

- **Versioned plural resources**: Endpoints live under `/api/v1/tasks` so breaking changes can be introduced cleanly in `/api/v2`.
- **Standard HTTP methods**: `GET` reads, `POST` creates (`201`), `PUT` updates (`200`), and `DELETE` removes (`200`) without putting action verbs in URLs.
- **Explicit status codes & JSON errors**: Validation errors and malformed JSON return `400`, missing tasks or routes return `404`, and unexpected failures return `500` without leaking stack traces.
- **Separation of concerns**: Routes, controllers, business logic, and storage are separated so unit tests run directly on `TaskService` and integration tests mount `createApp({ store: new TaskStore(':memory:') })`.

### Endpoints Summary

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | API metadata and resource links |
| `GET` | `/health` | Health check used by Render & CD verification |
| `GET` | `/docs` | Interactive Swagger UI documentation |
| `GET` | `/openapi.json` | Raw OpenAPI 3.0.3 specification |
| `GET` | `/api/v1/tasks` | List tasks (optional `?status=` and `?priority=`) |
| `GET` | `/api/v1/tasks/:id` | Get a single task |
| `POST` | `/api/v1/tasks` | Create a new task |
| `PUT` | `/api/v1/tasks/:id` | Update one or more fields on a task |
| `DELETE` | `/api/v1/tasks/:id` | Delete a task |

---

## Local Setup

Requires **Node.js 22+** (24 recommended).

```bash
npm install
copy .env.example .env   # On macOS/Linux: cp .env.example .env
npm run build
npm test
npm start
```

Open:
- API Root: `http://localhost:3000/`
- Health Check: `http://localhost:3000/health`
- Swagger Docs: `http://localhost:3000/docs`

### Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP server port (Render injects this automatically) |
| `NODE_ENV` | `development` | Runtime mode (`development` or `production`) |
| `CORS_ORIGIN` | `*` | Allowed CORS origin |
| `DATA_FILE` | `./data/tasks.json` | JSON file path, or `:memory:` for non-persistent runs |

> **Note on Render persistence:** Render's free tier uses an ephemeral filesystem, so `data/tasks.json` resets on each redeploy or restart. Switch `TaskStore` to a managed database (e.g., PostgreSQL) for permanent production data.

---

## GitHub & Render Setup

1. **Push this project to GitHub** (default branch `main`):
   ```bash
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. **Create a Render Web Service**:
   - Connect your GitHub repo (or deploy via `render.yaml` Blueprint).
   - Confirm settings: Build Command `npm ci && npm run build`, Start Command `npm start`, Health Check Path `/health`.
   - Under **Settings → Build & Deploy**, set **Auto-Deploy** to **Off** so deployments only happen after GitHub Actions tests pass.
   - Copy the **Deploy Hook URL** from **Settings → Build & Deploy**.
3. **Add GitHub Repository Secrets** (**Settings → Secrets and variables → Actions**):
   - `RENDER_DEPLOY_HOOK_URL`: your Render Deploy Hook URL
   - `RENDER_HEALTH_URL`: `https://<your-render-service>.onrender.com/health`

> Keep your Render Deploy Hook URL secret — never commit it to source control.

---

## How to Manually Trigger the Pipeline

1. Open your repository on **GitHub**.
2. Click the **Actions** tab.
3. Select **CI/CD Pipeline** in the left sidebar.
4. Click **Run workflow**, choose branch **`main`** (to run CI + CD) or a **`feature/*`** branch (to run CI only), and click **Run workflow**.

---

## Live Demo Checklist (Deliverable 5)

1. Show the live `/health` URL and Swagger UI (`/docs`) on Render.
2. Make a small change (for example, update the `name` string returned by `GET /` in `src/app.js` or bump `version` in `package.json`).
3. Commit and push to `main`:
   ```bash
   git add .
   git commit -m "demo: small API metadata update"
   git push origin main
   ```
4. Open the **Actions** tab to watch **Build, Test & Package** pass, upload `task-api-dist`, trigger **Deploy to Render & Verify**, and confirm the new `commit` SHA on `/health`.
5. Refresh the live Render URL to show the deployed change.
