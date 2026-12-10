"""
Multi-visitor Demo Sandbox Isolation tests:
1. Distinct session IDs provision completely separate demo restaurants & slugs.
2. Orders placed in Visitor A's sandbox are invisible to Visitor B's sandbox.
3. Resetting Visitor A's sandbox does not affect Visitor B's orders.
4. Table QR code URLs carry the visitor's session parameter.
5. Expired ephemeral sandboxes are garbage-collected without touching canonical demo-restaurant-01.
"""
from datetime import datetime, timedelta, timezone

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.database.connection import AsyncSessionLocal
from app.main import app
from app.modules.demo.service import cleanup_expired_demo_sandboxes


@pytest.mark.asyncio
async def test_concurrent_visitors_get_isolated_demo_sandboxes():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        res_a = await client.get("/api/v1/demo/bootstrap?preset=RESTAURANT&session=alice123")
        res_b = await client.get("/api/v1/demo/bootstrap?preset=RESTAURANT&session=bob99999")

        assert res_a.status_code == 200
        assert res_b.status_code == 200

        data_a = res_a.json()
        data_b = res_b.json()

        rest_a = data_a["restaurant"]
        rest_b = data_b["restaurant"]

        assert rest_a["id"] == "demo-restaurant-alice123"
        assert rest_b["id"] == "demo-restaurant-bob99999"
        assert rest_a["slug"] == "demo-alice123"
        assert rest_b["slug"] == "demo-bob99999"
        assert data_a["demoToken"] != data_b["demoToken"]

        # Place an order in Bob's sandbox
        menu_b = await client.get(f"/api/v1/restaurants/{rest_b['id']}/menu")
        assert menu_b.status_code == 200
        items_b = menu_b.json().get("items") or menu_b.json()
        first_item = items_b[0]

        order_b = await client.post(
            "/api/v1/orders",
            json={
                "restaurantId": rest_b["id"],
                "tableNumber": "02",
                "orderType": "DINE_IN",
                "items": [
                    {
                        "menuItemId": first_item["id"],
                        "name": first_item["name"],
                        "price": first_item["price"],
                        "quantity": 1,
                    }
                ],
            },
        )
        assert order_b.status_code == 201

        # Alice's sandbox must have 0 orders; Bob's must have 1
        orders_a = await client.get(
            f"/api/v1/orders/restaurant/{rest_a['id']}",
            headers={"Authorization": f"Bearer {data_a['demoToken']}"},
        )
        orders_b = await client.get(
            f"/api/v1/orders/restaurant/{rest_b['id']}",
            headers={"Authorization": f"Bearer {data_b['demoToken']}"},
        )
        assert orders_a.status_code == 200
        assert orders_b.status_code == 200
        assert len(orders_a.json()) == 0
        assert len(orders_b.json()) == 1

        # Resetting Alice's sandbox must NOT wipe Bob's order
        reset_a = await client.post("/api/v1/demo/reset?preset=RESTAURANT&session=alice123")
        assert reset_a.status_code == 200

        orders_b_after = await client.get(
            f"/api/v1/orders/restaurant/{rest_b['id']}",
            headers={"Authorization": f"Bearer {data_b['demoToken']}"},
        )
        assert orders_b_after.status_code == 200
        assert len(orders_b_after.json()) == 1

        # Table QR URLs in Alice's sandbox must include session=alice123
        tables_a = await client.get(
            f"/api/v1/restaurants/{rest_a['id']}/tables",
            headers={"Authorization": f"Bearer {data_a['demoToken']}"},
        )
        assert tables_a.status_code == 200
        tables_payload = tables_a.json()
        tbl_list = tables_payload.get("tables") if isinstance(tables_payload, dict) else tables_payload
        assert len(tbl_list) > 0
        qr_url = tbl_list[0].get("qrCodeUrl") or tbl_list[0].get("qr_code_url") or ""
        assert "demo-alice123" in qr_url

        # Cleanup expired sandboxes with ttl_seconds=-1 should purge ephemeral sandboxes cleanly
        async with AsyncSessionLocal() as db:
            purged = await cleanup_expired_demo_sandboxes(db, ttl_seconds=-1)
            assert purged >= 2


@pytest.mark.asyncio
async def test_demo_visitor_login_and_admin_tracking():
    from unittest.mock import patch

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # Missing name/contact -> 422
        bad = await client.post("/api/v1/demo/login", json={"name": "A"})
        assert bad.status_code == 422

        # Valid login -> 200 and persisted
        ok = await client.post(
            "/api/v1/demo/login",
            json={
                "session_id": "lead7788",
                "name": "Rahul Sharma",
                "email": "rahul@spiceroute.in",
                "phone": "+91 98765 43210",
                "restaurant_name": "Spice Route Bistro",
            },
        )
        assert ok.status_code == 200
        assert ok.json()["sessionId"] == "lead7788"

        # Bootstrap attaches preset to the visitor log
        boot = await client.get("/api/v1/demo/bootstrap?preset=FOOD_CART&session=lead7788")
        assert boot.status_code == 200

        # Platform Admin can view the visitor in /api/v1/admin/demo-visitors
        with patch(
            "app.core.security.rbac.verify_firebase_id_token",
            return_value={"uid": "admin1", "email": "ayan090912@gmail.com", "email_verified": True},
        ):
            adm = await client.get(
                "/api/v1/admin/demo-visitors",
                headers={"Authorization": "Bearer fake-admin-token"},
            )
            assert adm.status_code == 200
            visitors = adm.json()
            match = next((v for v in visitors if v["sessionId"] == "lead7788"), None)
            assert match is not None
            assert match["name"] == "Rahul Sharma"
            assert match["email"] == "rahul@spiceroute.in"
            assert match["restaurantName"] == "Spice Route Bistro"
            assert match["preset"] == "FOOD_CART"
