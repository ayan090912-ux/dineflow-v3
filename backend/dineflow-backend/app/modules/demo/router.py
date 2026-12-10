import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database.connection import get_db
from app.modules.demo.models import DemoVisitorLog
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


class DemoLoginRequest(BaseModel):
    session_id: Optional[str] = None
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    restaurant_name: Optional[str] = None
    firebase_id_token: Optional[str] = None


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


@router.post("/login")
async def demo_visitor_login(
    payload: DemoLoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Record a demo visitor's login details for the Platform Admin terminal and initialize their sandbox session."""
    raw_sid = (payload.session_id or "").strip() or uuid.uuid4().hex[:8]
    norm_session = normalize_session_id(raw_sid)
    if norm_session == "01":
        norm_session = uuid.uuid4().hex[:8]

    visitor_name = " ".join((payload.name or "").strip().split())[:120]
    visitor_email = (payload.email or "").strip().lower()[:180] or None
    visitor_phone = (payload.phone or "").strip()[:40] or None
    restaurant_name = " ".join((payload.restaurant_name or "").strip().split())[:160] or None
    auth_provider = "FORM"

    if payload.firebase_id_token:
        try:
            from app.core.security.firebase import verify_firebase_id_token
            claims = verify_firebase_id_token(payload.firebase_id_token)
            auth_provider = "GOOGLE"
            visitor_email = (claims.get("email") or visitor_email or "").strip().lower()[:180] or None
            if not visitor_name:
                visitor_name = (claims.get("name") or (visitor_email.split("@")[0] if visitor_email else "Google User")).strip()[:120]
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired Google sign-in token.",
            )
    else:
        if len(visitor_name) < 2:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please enter your full name to access the live demo.",
            )
        if not visitor_email and not visitor_phone:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Please enter your email address or phone number to access the live demo.",
            )

    client_ip = (
        request.headers.get("cf-connecting-ip")
        or request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        or (request.client.host if request.client else "127.0.0.1")
    )
    user_agent = (request.headers.get("user-agent") or "")[:500]
    now = datetime.now(timezone.utc)

    log_entry = DemoVisitorLog(
        id=f"dlog-{uuid.uuid4().hex[:12]}",
        session_id=norm_session,
        visitor_name=visitor_name,
        visitor_email=visitor_email,
        visitor_phone=visitor_phone,
        restaurant_name=restaurant_name,
        auth_provider=auth_provider,
        preset=None,
        ip_address=client_ip,
        user_agent=user_agent,
        logged_in_at=now,
    )
    db.add(log_entry)
    await db.commit()

    return {
        "status": "ok",
        "sessionId": norm_session,
        "visitor": {
            "id": log_entry.id,
            "name": visitor_name,
            "email": visitor_email,
            "phone": visitor_phone,
            "restaurantName": restaurant_name,
            "authProvider": auth_provider,
            "loggedInAt": now.isoformat(),
        },
    }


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
    if norm_session != "01":
        res_log = await db.execute(
            select(DemoVisitorLog)
            .where(DemoVisitorLog.session_id == norm_session)
            .order_by(DemoVisitorLog.logged_in_at.desc())
            .limit(1)
        )
        latest_log = res_log.scalar_one_or_none()
        if latest_log and not latest_log.preset:
            latest_log.preset = norm_preset
            await db.commit()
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
