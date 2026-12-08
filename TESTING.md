# Testing Guide

## Backend Tests (Pytest)
Run from `backend/dineflow-backend`:
```bash
.venv/bin/pytest tests/ -q
```
Run targeted security & multi-tenant regression tests:
```bash
.venv/bin/pytest tests/test_audit_security_regressions.py tests/test_security_hardening.py tests/test_tenant_security_hardening.py tests/test_admin_security.py -v
```

## Frontend Checks & Build
Run from `frontend`:
```bash
npm run typecheck
npm run build
npm audit --omit=dev
```
