from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.connection import get_db
from app.modules.demo.service import (
    DEMO_RESET_INTERVAL_SECONDS,
    ensure_demo_fresh,
    issue_demo_token,
    normalize_preset,
    normalize_session_id,
    reset_demo_restaurant,
)
from app.modules.websocket.manager import ws_manager

router = APIRouter()


def _serialize_demo_restaurant(rest, reset_at: datetime) -> dict:
    next_reset_at = reset_at + timedelta(seconds=DEMO_RESET_INTERVAL_SECONDS)
    now = datetime.now(timezone.utc)
    remaining_seconds = max(0, int((next_reset_at - now).total_seconds()))
    return {
        "id": rest.id,
        "name": rest.name,
        "slug": rest.slug,
        "publicSlug": rest.public_slug,
        "cuisine": rest.cuisine,
        "businessType": rest.business_type,
        "hasBar": rest.has_bar,
        "hasHookah": rest.has_hookah,
        "hasTables": rest.has_tables,
        "hasKitchen": rest.has_kitchen,
        "hasWaiter": rest.has_waiter,
        "hasInventory": rest.has_inventory,
        "hasBilling": rest.has_billing,
        "enabledModules": rest.enabled_modules or [],
        "address": rest.address,
        "phone": rest.phone,
        "email": rest.email,
        "ownerName": rest.owner_name,
        "ownerEmail": rest.owner_email,
        "ownerUid": rest.owner_uid,
        "isApproved": rest.is_approved,
        "lifecycleStatus": rest.lifecycle_status,
        "status": rest.status,
        "currency": rest.currency,
        "taxPercentage": rest.tax_percentage,
        "billingSettingsJson": rest.billing_settings_json or {},
        "theme": rest.theme_json or {},
        "isDemo": True,
        "demoLastResetAt": reset_at.isoformat(),
        "demoNextResetAt": next_reset_at.isoformat(),
        "resetIntervalSeconds": DEMO_RESET_INTERVAL_SECONDS,
        "remainingSeconds": remaining_seconds,
    }


async def broadcast_demo_reset(restaurant_id: str, reset_at: datetime):
    try:
        next_reset_at = reset_at + timedelta(seconds=DEMO_RESET_INTERVAL_SECONDS)
        await ws_manager.broadcast_event(
            restaurant_id=restaurant_id,
            event_type="DemoReset",
            payload={
                "restaurantId": restaurant_id,
                "demoLastResetAt": reset_at.isoformat(),
                "demoNextResetAt": next_reset_at.isoformat(),
                "resetIntervalSeconds": DEMO_RESET_INTERVAL_SECONDS,
            },
            target_audience=["CUSTOMER", "OWNER", "CART", "STAFF", "KITCHEN", "BAR", "HOOKAH", "WAITER", "DELIVERY", "POS"],
        )
    except Exception:
        pass


@router.get("/bootstrap")
async def bootstrap_demo(
    preset: Optional[str] = Query("RESTAURANT"),
    session: Optional[str] = Query(None, max_length=32),
    guest_name: Optional[str] = Query(None, max_length=40),
    db: AsyncSession = Depends(get_db),
):
    norm_preset = normalize_preset(preset)
    norm_session = normalize_session_id(session)
    rest, reset_at, did_reset = await ensure_demo_fresh(db, norm_preset, norm_session)
    if did_reset:
        await broadcast_demo_reset(rest.id, reset_at)
    next_reset_at = reset_at + timedelta(seconds=DEMO_RESET_INTERVAL_SECONDS)
    now = datetime.now(timezone.utc)
    clean_guest = " ".join((guest_name or "").strip().split())[:32]
    owner_label = f"{clean_guest} (Demo)" if clean_guest else "Guest Owner (Demo)"
    return {
        "restaurant": _serialize_demo_restaurant(rest, reset_at),
        "demoSessionId": norm_session,
        "demoToken": issue_demo_token(rest.id),
        "demoOwnerUser": {
            "id": f"demo-owner-{norm_session}",
            "name": owner_label,
            "email": f"demo+{norm_session}@dinely.food",
            "role": "OWNER",
            "restaurantId": rest.id,
            "scope": "OWNER",
        },
        "demoLastResetAt": reset_at.isoformat(),
        "demoNextResetAt": next_reset_at.isoformat(),
        "resetIntervalSeconds": DEMO_RESET_INTERVAL_SECONDS,
        "remainingSeconds": max(0, int((next_reset_at - now).total_seconds())),
        "serverNow": now.isoformat(),
        "wasAutoReset": did_reset,
    }


@router.post("/reset")
async def reset_demo(
    preset: Optional[str] = Query("RESTAURANT"),
    session: Optional[str] = Query(None, max_length=32),
    db: AsyncSession = Depends(get_db),
):
    norm_preset = normalize_preset(preset)
    norm_session = normalize_session_id(session)
    rest, reset_at = await reset_demo_restaurant(db, norm_preset, norm_session)
    await broadcast_demo_reset(rest.id, reset_at)
    next_reset_at = reset_at + timedelta(seconds=DEMO_RESET_INTERVAL_SECONDS)
    now = datetime.now(timezone.utc)
    return {
        "status": "reset",
        "demoSessionId": norm_session,
        "restaurant": _serialize_demo_restaurant(rest, reset_at),
        "demoToken": issue_demo_token(rest.id),
        "demoLastResetAt": reset_at.isoformat(),
        "demoNextResetAt": next_reset_at.isoformat(),
        "resetIntervalSeconds": DEMO_RESET_INTERVAL_SECONDS,
        "remainingSeconds": DEMO_RESET_INTERVAL_SECONDS,
        "serverNow": now.isoformat(),
    }
