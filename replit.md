# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Python ML**: scikit-learn, XGBoost, pandas, numpy, imbalanced-learn, joblib

## Artifacts

### `artifacts/lung-cancer-ml` — Lung Cancer Survival Predictor (React + Vite)
- Preview path: `/`
- Multi-page React app: Dashboard, Predict Survival, Model Analytics
- Uses `@workspace/api-client-react` for generated React Query hooks

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   │   └── src/
│   │       ├── ml/         # Python ML scripts
│   │       │   ├── lung_cancer_ml.py   # ML pipeline (scikit-learn + XGBoost)
│   │       │   └── ml_server.py        # Python bridge (stdin/stdout JSON)
│   │       └── routes/
│   │           ├── health.ts
│   │           └── ml.ts   # ML API routes (spawns python3)
│   └── lung-cancer-ml/     # React frontend
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts (single workspace package)
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, lib/integrations/*, scripts)
├── tsconfig.base.json      # Shared TS options (composite, bundler resolution, es2022)
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## ML Pipeline Architecture

The ML system uses a Python subprocess pattern:
1. Express route (`artifacts/api-server/src/routes/ml.ts`) receives REST request
2. Spawns `python3 artifacts/api-server/src/ml/ml_server.py <command>` as a child process
3. Python script loads/runs the ML pipeline from `lung_cancer_ml.py`
4. State is persisted between calls via `joblib` files in the `ml/` directory
5. JSON output is returned to Express and validated with Zod schemas

### ML Models Trained
- Logistic Regression
- Random Forest
- Gradient Boosting (typically best performer, ~98.75% AUC)
- SVM
- XGBoost

### API Endpoints
- `POST /api/ml/train` — Train all 5 models on 5000 synthetic patients
- `POST /api/ml/predict` — Predict survival for a patient
- `GET /api/ml/status` — Check if models are trained
- `GET /api/ml/metrics` — Model comparison table
- `GET /api/ml/feature-importance` — Feature importance from best model
- `GET /api/ml/roc-curves` — ROC curve data for all models
- `GET /api/ml/correlation` — Correlation matrix

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes: `src/routes/index.ts` mounts sub-routers; `src/routes/health.ts` exposes `GET /health` (full path: `/api/health`); `src/routes/ml.ts` exposes all ML endpoints
- Depends on: `@workspace/db`, `@workspace/api-zod`
- `pnpm --filter @workspace/api-server run dev` — run the dev server
- `pnpm --filter @workspace/api-server run build` — production esbuild bundle (`dist/index.cjs`)
- Build bundles an allowlist of deps (express, cors, pg, drizzle-orm, zod, etc.) and externalizes the rest

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config.
Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec.
Note: `@tanstack/react-query` is a `peerDependency` here to avoid duplicate instances.

### `scripts` (`@workspace/scripts`)

Utility scripts package.
