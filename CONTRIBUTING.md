# Contributing to Dinely Cloud

## Development Workflow
1. Create a feature or fix branch from the active integration branch.
2. Keep backend changes modular inside `backend/dineflow-backend/app/modules/<domain>/` and shared security/infra in `app/core/`.
3. Keep frontend domain clients in `frontend/src/packages/api/domains/` and shared UI primitives in `frontend/src/packages/ui/`.
4. Never commit `.env`, `.env.production`, private keys, or database dumps.

## Pre-PR Checklist
- Backend `pytest` security & domain tests pass.
- Frontend `npm run typecheck` passes with zero errors.
- Frontend `npm run build` succeeds cleanly.
- New endpoints enforce authentication (`CallerContext`), strict tenant isolation (`restaurant_id`), and rate limits where appropriate.
