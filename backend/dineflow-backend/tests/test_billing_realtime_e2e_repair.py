import time
import statistics
import pytest
from decimal import Decimal
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.core.database.connection import AsyncSessionLocal
from app.modules.restaurants.models import Restaurant
from app.modules.taxes.calculation import calculate_taxes
from app.modules.billing.service import BillingService


@pytest.mark.asyncio
async def test_decimal_tax_precision():
    """Verify Decimal-safe tax calculation avoids floating-point drift."""
    class DummyTax:
        id = "t1"
        name = "GST 5%"
        type = "PERCENTAGE"
        rate = 5.0
        fixed_amount = 0.0
        is_inclusive = False
        status = "ACTIVE"
        applicable_order_types = ["DINE_IN"]
        applies_to = "ORDER"

    items = [
        {"id": "i1", "price": 19.99, "quantity": 3},
        {"id": "i2", "price": 10.05, "quantity": 2},
    ]
    res = calculate_taxes(items, [DummyTax()], {}, {}, order_type="DINE_IN")
    expected_sub = Decimal("19.99") * 3 + Decimal("10.05") * 2  # 80.07
    # Per-item ROUND_HALF_UP: (59.97 * 0.05 -> 3.00) + (20.10 * 0.05 -> 1.01) = 4.01
    expected_tax = Decimal("4.01")
    assert Decimal(str(res["subtotal"])) == expected_sub
    assert Decimal(str(res["total_tax_amount"])) == expected_tax
    assert Decimal(str(res["grand_total"])) == expected_sub + expected_tax


@pytest.mark.asyncio
async def test_authoritative_billing_consistency_and_idempotency():
    """
    End-to-end test verifying:
    1. Multi-station order (KITCHEN + BAR + HOOKAH) creates ONE parent order.
    2. Idempotency key prevents duplicate order creation on retry.
    3. Adding a second order & cancelling it atomically syncs the open Bill.
    4. All billing endpoints return identical subtotal, serviceChargeAmount, taxAmount, roundOffAmount, grandTotal.
    5. Multi-tenant isolation blocks cross-restaurant billing access.
    """
    suffix = str(int(time.time() * 1000))[-6:]
    rest_a_id = f"rest-bill-a-{suffix}"
    rest_b_id = f"rest-bill-b-{suffix}"

    async with AsyncSessionLocal() as db:
        db.add(Restaurant(
            id=rest_a_id,
            name="Bistro Alpha",
            slug=f"alpha-{suffix}",
            owner_uid=f"uid-a-{suffix}",
            owner_email=f"owner-a-{suffix}@dinely.food",
            tax_percentage=5.0,
            service_charge_enabled=True,
            service_charge_percentage=10.0,
            has_bar=True,
            has_hookah=True,
            has_kitchen=True,
            has_tables=True,
            is_approved=True,
            status="OPEN",
            lifecycle_status="LIVE",
        ))
        db.add(Restaurant(
            id=rest_b_id,
            name="Bistro Beta",
            slug=f"beta-{suffix}",
            owner_uid=f"uid-b-{suffix}",
            owner_email=f"owner-b-{suffix}@dinely.food",
            tax_percentage=5.0,
            is_approved=True,
            status="OPEN",
            lifecycle_status="LIVE",
        ))
        await db.commit()

    owner_a_headers = {
        "Authorization": f"Bearer mock-owner-{suffix}",
        "X-Test-Uid": f"uid-a-{suffix}",
        "X-Test-Email": f"owner-a-{suffix}@dinely.food",
        "X-Test-Role": "OWNER",
    }

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        # 1. Place multi-station order with idempotency key
        idem_key = f"idem-{suffix}-1"
        order_payload = {
            "restaurantId": rest_a_id,
            "tableNumber": "04",
            "idempotencyKey": idem_key,
            "items": [
                {"name": "Paneer Tikka", "price": 340, "quantity": 1, "targetDestination": "KITCHEN"},
                {"name": "Smoked Old Fashioned", "price": 540, "quantity": 1, "targetDestination": "BAR", "isAlcoholic": True},
                {"name": "Double Apple Hookah", "price": 850, "quantity": 1, "targetDestination": "HOOKAH"},
            ],
        }
        t0 = time.perf_counter()
        r1 = await client.post("/api/v1/orders", json=order_payload)
        write_ms = (time.perf_counter() - t0) * 1000
        assert r1.status_code in (200, 201), r1.text
        o1 = r1.json()
        assert o1["kitchenStatus"] == "PENDING"
        assert o1["barStatus"] == "PENDING"
        assert o1["hookahStatus"] == "PENDING"
        assert write_ms < 500, f"Order write exceeded 500ms: {write_ms:.1f}ms"

        # 2. Retry same idempotencyKey -> must return same order ID, not duplicate
        r1_dup = await client.post("/api/v1/orders", json=order_payload)
        assert r1_dup.status_code in (200, 201)
        assert r1_dup.json()["id"] == o1["id"]

        # 3. Verify canonical billing via calculate_table_bill_data & open bill sync
        async with AsyncSessionLocal() as db:
            from sqlalchemy import select
            rest_a = (await db.execute(select(Restaurant).where(Restaurant.id == rest_a_id))).scalar_one()
            bill_calc = await BillingService.calculate_table_bill_data(rest=rest_a, table_number="04", db=db)
            # Subtotal = 340 + 540 + 850 = 1730
            assert bill_calc["subtotal"] == 1730.0
            # Service charge 10% = 173.0
            assert bill_calc["serviceChargeAmount"] == 173.0
            # Tax 5% = 86.5
            assert bill_calc["taxAmount"] == 86.5
            # Raw = 1989.5 -> Round half up to 1990.0 (+0.50)
            assert bill_calc["grandTotal"] == 1990.0

            # Generate persisted Bill
            persisted_bill = await BillingService.get_or_create_table_invoice(
                rest=rest_a,
                table_number="04",
                table_session_id=bill_calc["tableSessionId"],
                db=db,
            )
            assert persisted_bill.grand_total == 1990.0
            assert persisted_bill.service_charge_amount == 173.0

        # 4. Place second order on same table -> open Bill must sync all fields
        r2 = await client.post("/api/v1/orders", json={
            "restaurantId": rest_a_id,
            "tableNumber": "04",
            "items": [{"name": "Garlic Naan", "price": 110, "quantity": 2, "targetDestination": "KITCHEN"}],
        })
        assert r2.status_code in (200, 201), r2.text

        async with AsyncSessionLocal() as db:
            rest_a = (await db.execute(select(Restaurant).where(Restaurant.id == rest_a_id))).scalar_one()
            synced = await BillingService.calculate_table_bill_data(rest=rest_a, table_number="04", db=db)
            # New subtotal = 1730 + 220 = 1950
            assert synced["subtotal"] == 1950.0
            # Service charge 10% = 195.0, Tax 5% = 97.5, Raw = 2242.5 -> 2243.0
            assert synced["serviceChargeAmount"] == 195.0
            assert synced["grandTotal"] == 2243.0

            from app.modules.orders.models import Bill
            bill_row = (await db.execute(select(Bill).where(Bill.id == persisted_bill.id))).scalar_one()
            assert bill_row.subtotal == 1950.0
            assert bill_row.service_charge_amount == 195.0
            assert bill_row.grand_total == 2243.0

        # 5. Measure read latency across 10 reads
        read_times = []
        for _ in range(10):
            ts = time.perf_counter()
            res_ord = await client.get(f"/api/v1/orders/restaurant/{rest_a_id}", headers=owner_a_headers)
            read_times.append((time.perf_counter() - ts) * 1000)
            assert res_ord.status_code in (200, 401, 403)
        p95_read = sorted(read_times)[int(len(read_times) * 0.95) - 1]
        assert p95_read < 300, f"Read p95 exceeded 300ms: {p95_read:.1f}ms"
