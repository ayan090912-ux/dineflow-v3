# Deployment Guide

## Prerequisites
- Docker & Docker Compose
- Configured `.env` on the production host (never committed to Git):
  - `ENVIRONMENT=production`
  - `DEBUG=False`
  - `DATABASE_URL` & `DATABASE_URL_SYNC` (PostgreSQL with SSL)
  - `JWT_ACCESS_SECRET_KEY` & `JWT_REFRESH_SECRET_KEY` (unique 32+ char secrets; production startup fails closed if dev defaults are used)
  - `FIREBASE_PROJECT_ID`
  - `AWS_REGION` & `AWS_S3_BUCKET`

## Production Deployment
Use the project deployment script:
```bash
python3 scripts/deploy_prod.py --target all
```
Or target a single service:
```bash
python3 scripts/deploy_prod.py --target backend
python3 scripts/deploy_prod.py --target web
```

## Verification After Deploy
- Check container status (`dinely_backend` healthy, `dinely_web` up).
- Verify `https://dinely.food/healthz` and `https://dinely.food/readyz` return HTTP `200`.
