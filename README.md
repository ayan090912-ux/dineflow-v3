# Dinely Cloud

Multi-tenant Restaurant Operating System powering QR table ordering, real-time Kitchen/Bar/Hookah/Waiter/Cart/Delivery terminals, authoritative server-side billing, and live interactive demos.

## Tech Stack
- **Backend**: FastAPI (Python 3.9+), SQLAlchemy 2.x (AsyncPG / aiosqlite), Alembic, Pydantic v2, Argon2, python-jose, Firebase Admin SDK, WebSockets.
- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Motion, Recharts, Lucide Icons, Nginx (production reverse proxy).
- **Infrastructure**: Docker Compose (`dinely_backend` + `dinely_web`), AWS RDS PostgreSQL, AWS S3, Let's Encrypt TLS.

## Repository Structure
- `backend/dineflow-backend/` — Modular FastAPI backend (`app/core/`, `app/modules/*`, `tests/`, `alembic/`).
- `frontend/` — React SPA (`src/apps/*`, `src/packages/*`, `nginx.conf`, `Dockerfile`).
- `scripts/` — Local dev (`dev-mac.sh`), DB seeding, and production deployment (`deploy_prod.py`).
- `docker-compose.prod.yml` — Production container orchestration.

## Quick Start
1. Copy `.env.example` to `.env` (and configure `DATABASE_URL`, `JWT_ACCESS_SECRET_KEY`, `JWT_REFRESH_SECRET_KEY`, `FIREBASE_PROJECT_ID`).
2. **Backend**:
   ```bash
   cd backend/dineflow-backend
   .venv/bin/uvicorn app.main:app --reload --port 8000
   ```
3. **Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Additional Documentation
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [SECURITY.md](SECURITY.md)
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [TESTING.md](TESTING.md)
- [CONTRIBUTING.md](CONTRIBUTING.md)
