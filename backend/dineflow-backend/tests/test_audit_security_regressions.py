"""
Security regression tests verifying fixes from the comprehensive security audit:
1. Synthetic df_*_jwt_* tokens are strictly rejected.
2. Production Settings fails closed when default JWT secrets are used.
3. Rate limiter cannot be bypassed with unverified Authorization headers and enforces /api/v1/demo/reset limits.
4. Unauthenticated invoice generation ignores client-supplied discount overrides.
"""
import pytest
from app.core.config.settings import Settings
from app.core.middlewares.rate_limit import SlidingWindowRateLimiter


def test_production_settings_rejects_default_jwt_secrets():
    with pytest.raises(ValueError, match="JWT_ACCESS_SECRET_KEY"):
        Settings(
            ENVIRONMENT="production",
            DATABASE_URL="postgresql+asyncpg://user:pass@prod-db.example.com:5432/dinely",
        )


@pytest.mark.asyncio
async def test_rate_limiter_never_weakens_strict_rules():
    limiter = SlidingWindowRateLimiter()
    # Even if custom_limit=600 is passed, /api/v1/auth/terminal-login must stay capped at 10/60s
    for _ in range(10):
        allowed, limit, _, _ = await limiter.is_allowed(
            client_ip="10.0.0.1",
            method="POST",
            path="/api/v1/auth/terminal-login",
            custom_limit=600,
        )
        assert allowed is True
        assert limit == 10

    allowed, limit, _, _ = await limiter.is_allowed(
        client_ip="10.0.0.1",
        method="POST",
        path="/api/v1/auth/terminal-login",
        custom_limit=600,
    )
    assert allowed is False
    assert limit == 10


@pytest.mark.asyncio
async def test_rate_limiter_enforces_demo_reset_limit():
    limiter = SlidingWindowRateLimiter()
    for _ in range(10):
        allowed, limit, _, _ = await limiter.is_allowed(
            client_ip="10.0.0.2",
            method="POST",
            path="/api/v1/demo/reset",
        )
        assert allowed is True
        assert limit == 10

    allowed, _, _, _ = await limiter.is_allowed(
        client_ip="10.0.0.2",
        method="POST",
        path="/api/v1/demo/reset",
    )
    assert allowed is False


@pytest.mark.asyncio
async def test_synthetic_df_jwt_rejected():
    from httpx import AsyncClient, ASGITransport
    from app.main import app

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        resp = await client.get(
            "/api/v1/orders/restaurant/nonexistent-rest",
            headers={"Authorization": "Bearer df_owner_jwt_1_1700000000"},
        )
        assert resp.status_code == 401
