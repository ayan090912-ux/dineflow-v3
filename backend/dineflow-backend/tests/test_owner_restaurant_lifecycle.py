"""
Tests for Owner Terminal self-service restaurant suspend, reactivate, and soft-delete endpoints.
Verifies authentication (401), cross-tenant isolation (403), and happy-path lifecycle transitions.
"""
import uuid
import pytest
from httpx import ASGITransport, AsyncClient
from jose import jwt as jose_jwt

from app.core.config.settings import get_settings
from app.core.database.connection import AsyncSessionLocal
from app.main import app
from app.modules.restaurants.models import Restaurant


def _make_owner_token(uid: str, email: str, restaurant_id: str) -> str:
    settings = get_settings()
    return jose_jwt.encode(
        {
            "sub": uid,
            "uid": uid,
            "email": email,
            "role": "RESTAURANT_OWNER",
            "scope": "OWNER",
            "restaurant_id": restaurant_id,
        },
        settings.JWT_ACCESS_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


@pytest.mark.asyncio
async def test_owner_suspend_reactivate_delete_and_tenant_isolation():
    rest_id = f"rest-life-{uuid.uuid4().hex[:8]}"
    owner_a_uid = f"owner-a-{uuid.uuid4().hex[:6]}"
    owner_a_email = f"{owner_a_uid}@example.com"
    owner_b_uid = f"owner-b-{uuid.uuid4().hex[:6]}"
    owner_b_email = f"{owner_b_uid}@example.com"

    async with AsyncSessionLocal() as db:
        db.add(
            Restaurant(
                id=rest_id,
                name="Lifecycle Test Bistro",
                slug=f"life-{uuid.uuid4().hex[:6]}",
                public_slug=f"life-{uuid.uuid4().hex[:6]}",
                cuisine="Indian",
                business_type="RESTAURANT",
                owner_uid=owner_a_uid,
                owner_email=owner_a_email,
                is_approved=True,
                lifecycle_status="LIVE",
                status="OPEN",
            )
        )
        await db.commit()

    token_a = _make_owner_token(owner_a_uid, owner_a_email, rest_id)
    token_b = _make_owner_token(owner_b_uid, owner_b_email, "other-rest-999")

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Unauthenticated -> 401
        r_unauth = await client.post(f"/api/v1/restaurants/{rest_id}/suspend")
        assert r_unauth.status_code == 401

        # 2. Cross-tenant Owner B -> 403
        r_cross_susp = await client.post(
            f"/api/v1/restaurants/{rest_id}/suspend",
            headers={"Authorization": f"Bearer {token_b}"},
        )
        assert r_cross_susp.status_code == 403

        r_cross_del = await client.delete(
            f"/api/v1/restaurants/{rest_id}",
            headers={"Authorization": f"Bearer {token_b}"},
        )
        assert r_cross_del.status_code == 403

        # 3. Owner A suspends -> 200
        r_susp = await client.post(
            f"/api/v1/restaurants/{rest_id}/suspend",
            json={"reason": "Holiday break"},
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert r_susp.status_code == 200
        assert r_susp.json()["lifecycleStatus"] == "SUSPENDED"
        assert r_susp.json()["operationalStatus"] == "CLOSED"

        # 4. Owner A reactivates -> 200
        r_react = await client.post(
            f"/api/v1/restaurants/{rest_id}/reactivate",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert r_react.status_code == 200
        assert r_react.json()["lifecycleStatus"] == "LIVE"
        assert r_react.json()["operationalStatus"] == "OPEN"

        # 5. Owner A soft-deletes -> 200
        r_del = await client.delete(
            f"/api/v1/restaurants/{rest_id}?reason=Closing%20branch",
            headers={"Authorization": f"Bearer {token_a}"},
        )
        assert r_del.status_code == 200
        assert r_del.json()["lifecycleStatus"] == "DELETED"
