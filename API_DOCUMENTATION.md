# Dinely Cloud — API Documentation

Base URL (Production): `https://dinely.food/api/v1`

## Health & Readiness
- `GET /healthz` — Lightweight container liveness check.
- `GET /readyz` — Database readiness check.

## Authentication
- `POST /api/v1/auth/terminal-login` (alias `/api/v1/auth/staff/login`) — Staff terminal authentication returning signed HS256 JWT.
- `POST /api/v1/auth/platform/login` — Platform admin login.
- `POST /api/v1/auth/refresh` — Refresh access token.
- `POST /api/v1/auth/logout` / `POST /api/v1/auth/logout-all` — Session revocation.
- Restaurant owners authenticate via Firebase ID tokens (`Authorization: Bearer <firebase_id_token>`).

## Core Domain Endpoints
- **Restaurants**: `/api/v1/restaurants` (signup, tenant resolution, settings, branding image upload, staff management, workspace modules).
- **Menu & Categories**: `/api/v1/menu` (categories, items, station routing `KITCHEN`/`BAR`/`HOOKAH`, hookah customization).
- **Tables & Sessions**: `/api/v1/restaurants/{restaurant_id}/tables` (QR codes, table sessions, close-session).
- **Orders**: `/api/v1/orders` (create order with server-enforced catalog pricing, status transitions, collect/deliver, ETA, pickup codes).
- **Billing & Payments**: `/api/v1/restaurants/{restaurant_id}/billing` (running bill, authoritative invoice generation, Razorpay/Cashfree webhooks with HMAC-SHA256 verification, payment recording).
- **Demo**: `/api/v1/demo/bootstrap`, `POST /api/v1/demo/reset` (rate-limited live demo provisioning & 10-minute auto-reset).
- **WebSockets**: `/api/v1/ws/{restaurant_id}/{role}` (authenticated real-time station & customer updates).
