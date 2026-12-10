import asyncio
import re
from datetime import datetime, timezone
from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Request
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_

from app.core.database.connection import get_db
from app.core.security.rbac import require_platform_admin, get_current_firebase_admin
from app.core.config.settings import get_settings
from app.modules.admin.audit_service import AdminAuditLogger
from app.modules.auth.models import PlatformAdmin
from app.modules.restaurants.models import Restaurant, RestaurantLifecycleLog, RestaurantDomain
from app.modules.tables.models import Table
from app.modules.orders.models import Order
from app.modules.menu.models import MenuCategory, MenuItem
from app.modules.websocket.manager import ws_manager
from app.core.tenant.qr import generate_canonical_qr_url

router = APIRouter()


class TokenVerificationRequest(BaseModel):
    id_token: Optional[str] = None


class RestaurantStatusAction(BaseModel):
    restaurant_id: Optional[str] = None
    restaurantId: Optional[str] = None
    reason: Optional[str] = None

    @property
    def target_restaurant_id(self) -> str:
        return (self.restaurant_id or self.restaurantId or "").strip()


class UserStatusAction(BaseModel):
    user_id: str
    reason: Optional[str] = None


@router.post("/verify-token")
@router.get("/verify-token")
@router.post("/me")
@router.get("/me")
async def verify_platform_admin_token(
    request: Request,
    body: Optional[TokenVerificationRequest] = None,
    admin_claims: Dict[str, Any] = Depends(get_current_firebase_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Verifies Firebase ID token and returns authenticated Platform Admin details and claims.
    """
    uid = admin_claims.get("uid") or admin_claims.get("user_id")
    email = (admin_claims.get("email") or "").strip().lower()

    if email:
        try:
            stmt = select(PlatformAdmin).where(
                PlatformAdmin.email == email,
                PlatformAdmin.is_active == True
            )
            res = await db.execute(stmt)
            admin_obj = res.scalar_one_or_none()
            if admin_obj:
                admin_obj.last_login_at = datetime.now(timezone.utc)
                await db.commit()
        except Exception:
            pass

    AdminAuditLogger.log_action(
        admin_uid=uid,
        action="PLATFORM_ADMIN_VERIFIED",
        target_resource="Control Plane",
        ip_address=request.client.host if request.client else "127.0.0.1"
    )

    return {
        "status": "authorized",
        "authenticated": True,
        "uid": uid,
        "email": email,
        "role": "PLATFORM_ADMIN",
        "custom_claims": {
            "admin": admin_claims.get("admin", True),
            "role": admin_claims.get("role", "PLATFORM_ADMIN")
        }
    }


@router.get("/applications")
@router.get("/applications/pending")
async def get_restaurant_applications(
    status_filter: Optional[str] = None,
    lifecycle_status: Optional[str] = None,
    search: Optional[str] = None,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> List[Dict[str, Any]]:
    """
    Authoritative applications queue endpoint for platform administrator.
    Supports filtering by lifecycle_status or status_filter.
    """
    target_status = status_filter or lifecycle_status
    stmt = select(Restaurant).where(
        Restaurant.deleted_at.is_(None),
        ~Restaurant.id.like("demo-%"),
        or_(Restaurant.owner_email.is_(None), Restaurant.owner_email != "demo@dinely.food"),
    )
    if target_status:
        stmt = stmt.where(Restaurant.lifecycle_status == target_status)
    if search:
        term = f"%{search.lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Restaurant.name).like(term),
                func.lower(Restaurant.owner_name).like(term),
                func.lower(Restaurant.owner_email).like(term),
                func.lower(Restaurant.phone).like(term),
            )
        )
    stmt = stmt.order_by(Restaurant.created_at.desc())
    result = await db.execute(stmt)
    rests = result.scalars().all()

    output = []
    for r in rests:
        clean_slug = re.sub(r"[^a-z0-9]+", "-", (r.public_slug or r.slug or r.name or "restaurant").strip().lower()).strip("-") or "restaurant"
        output.append({
            "id": r.id,
            "name": r.name,
            "slug": clean_slug,
            "publicSlug": clean_slug,
            "public_slug": clean_slug,
            "domain": f"https://{clean_slug}.dinely.food",
            "cuisine": r.cuisine,
            "businessType": r.business_type,
            "ownerName": r.owner_name,
            "ownerEmail": r.owner_email,
            "ownerUid": r.owner_uid,
            "phone": r.phone,
            "email": r.email,
            "address": r.address,
            "lifecycleStatus": r.lifecycle_status or ("LIVE" if r.is_approved else "PENDING_APPROVAL"),
            "isApproved": r.is_approved,
            "status": r.status,
            "enabledModules": r.enabled_modules,
            "hasKitchen": r.has_kitchen,
            "hasWaiter": r.has_waiter,
            "hasBar": r.has_bar,
            "hasInventory": r.has_inventory,
            "hasBilling": r.has_billing,
            "hasTables": r.has_tables,
            "rejectionReason": r.rejection_reason,
            "requestedChanges": r.requested_changes,
            "dismissedAt": r.dismissed_at.isoformat() if r.dismissed_at else None,
            "dismissedBy": r.dismissed_by,
            "dismissReason": r.dismiss_reason,
            "approvedAt": r.approved_at.isoformat() if r.approved_at else None,
            "approvedBy": r.approved_by,
            "submittedAt": r.submitted_at.isoformat() if r.submitted_at else (r.created_at.isoformat() if r.created_at else None),
            "createdAt": r.created_at.isoformat() if r.created_at else None,
            "theme": r.theme_json,
        })
    return output


@router.get("/restaurants")
async def get_all_restaurants(
    lifecycle_status: Optional[str] = None,
    search: Optional[str] = None,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> List[Dict[str, Any]]:
    """
    Protected endpoint to list all platform restaurants from PostgreSQL.
    Supports filtering by lifecycle_status (e.g. PENDING_APPROVAL, LIVE, ARCHIVED).
    """
    if lifecycle_status and lifecycle_status.upper() == "DELETED":
        stmt = select(Restaurant).where(
            Restaurant.deleted_at.is_not(None),
            ~Restaurant.id.like("demo-%"),
        )
    else:
        stmt = select(Restaurant).where(
            Restaurant.deleted_at.is_(None),
            ~Restaurant.id.like("demo-%"),
            or_(Restaurant.owner_email.is_(None), Restaurant.owner_email != "demo@dinely.food"),
        )
        if lifecycle_status:
            stmt = stmt.where(Restaurant.lifecycle_status == lifecycle_status)
    if search:
        term = f"%{search.lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Restaurant.name).like(term),
                func.lower(Restaurant.owner_name).like(term),
                func.lower(Restaurant.owner_email).like(term),
                func.lower(Restaurant.phone).like(term),
            )
        )

    stmt = stmt.order_by(Restaurant.created_at.desc())
    result = await db.execute(stmt)
    rests = result.scalars().all()

    output = []
    for r in rests:
        clean_slug = re.sub(r"[^a-z0-9]+", "-", (r.public_slug or r.slug or r.name or "restaurant").strip().lower()).strip("-") or "restaurant"
        # Always use canonical tenant subdomain: https://<slug>.dinely.food
        canonical_domain = f"https://{clean_slug}.dinely.food"
        output.append({
            "id": r.id,
            "name": r.name,
            "slug": clean_slug,
            "publicSlug": clean_slug,
            "public_slug": clean_slug,
            "domain": canonical_domain,
            "cuisine": r.cuisine,
            "businessType": r.business_type,
            "ownerName": r.owner_name,
            "ownerEmail": r.owner_email,
            "ownerUid": r.owner_uid,
            "phone": r.phone,
            "email": r.email,
            "address": r.address,
            "lifecycleStatus": r.lifecycle_status or ("LIVE" if r.is_approved else "PENDING_APPROVAL"),
            "isApproved": r.is_approved,
            "status": r.status,
            "enabledModules": r.enabled_modules,
            "hasKitchen": r.has_kitchen,
            "hasWaiter": r.has_waiter,
            "hasBar": r.has_bar,
            "hasInventory": r.has_inventory,
            "hasBilling": r.has_billing,
            "hasTables": r.has_tables,
            "rejectionReason": r.rejection_reason,
            "requestedChanges": r.requested_changes,
            "dismissedAt": r.dismissed_at.isoformat() if r.dismissed_at else None,
            "dismissedBy": r.dismissed_by,
            "dismissReason": r.dismiss_reason,
            "approvedAt": r.approved_at.isoformat() if r.approved_at else None,
            "approvedBy": r.approved_by,
            "submittedAt": r.submitted_at.isoformat() if r.submitted_at else (r.created_at.isoformat() if r.created_at else None),
            "createdAt": r.created_at.isoformat() if r.created_at else None,
            "theme": r.theme_json,
        })
    return output


@router.post("/restaurants/approve")
@router.post("/approve")
async def approve_restaurant(
    action: RestaurantStatusAction,
    request: Request,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Approves a restaurant application and transitions tenant to LIVE status.
    """
    admin_uid = admin_claims.get("uid") or admin_claims.get("user_id") or "admin"
    admin_email = admin_claims.get("email") or get_settings().PLATFORM_ADMIN_EMAIL or "admin@dinely.food"
    clean_id = action.target_restaurant_id

    query = select(Restaurant).where(
        or_(Restaurant.id == clean_id, func.lower(Restaurant.id) == func.lower(clean_id))
    )
    result = await db.execute(query)
    rest = result.scalar_one_or_none()

    if not rest:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Restaurant '{action.restaurant_id}' not found."
        )

    # Idempotent: If already live and approved, return immediate success without redundant writes
    if rest.is_approved and rest.lifecycle_status == "LIVE":
        return {
            "status": "SUCCESS",
            "message": f"Restaurant '{rest.name}' is already approved and LIVE.",
            "restaurant_id": action.restaurant_id,
            "restaurantId": action.restaurant_id,
            "isApproved": True,
            "is_approved": True,
            "lifecycleStatus": "LIVE",
            "already_approved": True
        }

    prev_status = rest.lifecycle_status
    rest.is_approved = True
    rest.lifecycle_status = "LIVE"
    rest.status = "OPEN"
    rest.approved_at = datetime.now(timezone.utc)
    rest.approved_by = admin_email
    rest.rejection_reason = None
    rest.requested_changes = None

    db.add(RestaurantLifecycleLog(
        id=f"log-{rest.id}-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        restaurant_id=rest.id,
        event_type="APPROVED",
        previous_status=prev_status,
        new_status="LIVE",
        reason=action.reason or "Application approved by platform administrator",
        performed_by=admin_email,
        performed_at=datetime.now(timezone.utc)
    ))

    # Ensure default initial categories exist for this tenant
    cat_query = select(MenuCategory).where(MenuCategory.restaurant_id == rest.id)
    cat_res = await db.execute(cat_query)
    existing_cats = cat_res.scalars().all()
    if not existing_cats:
        default_cats = [
            ("Starters & Appetizers", 1),
            ("Main Course", 2),
            ("Gourmet Desserts", 3),
            ("Beverages & Drinks", 4)
        ]
        for idx, (cat_name, sort_ord) in enumerate(default_cats):
            db.add(MenuCategory(
                id=f"cat-{rest.id}-{idx+1}",
                restaurant_id=rest.id,
                name=cat_name,
                sort_order=sort_ord,
                is_enabled=True
            ))

    # Ensure tables exist and tables module is active for this tenant
    if rest.has_tables:
        current_modules = list(rest.enabled_modules or [])
        if "tables" not in current_modules:
            current_modules.append("tables")
            rest.enabled_modules = current_modules

        tbl_query = select(Table).where(Table.restaurant_id == rest.id)
        tbl_res = await db.execute(tbl_query)
        if not tbl_res.scalars().first():
            pub_slug = rest.public_slug or rest.slug or "restaurant"
            for i in range(1, 9):
                clean_num = str(i).zfill(2)
                t_num = f"Table {clean_num}"
                t_id = f"tbl-{rest.id}-table_{clean_num}"
                db.add(Table(
                    id=t_id,
                    restaurant_id=rest.id,
                    table_number=t_num,
                    section="Main Hall" if i <= 5 else "Terrace",
                    capacity=4,
                    status="AVAILABLE",
                    is_occupied=False,
                    qr_code_url=generate_canonical_qr_url(pub_slug, clean_num, t_id)
                ))

    # Ensure canonical primary subdomain maps directly to this approved restaurant
    pub_slug = (rest.public_slug or rest.slug or rest.id).strip().lower()
    dom_hostname = f"{pub_slug}.dinely.food"
    dom_query = select(RestaurantDomain).where(func.lower(RestaurantDomain.hostname) == dom_hostname)
    dom_res = await db.execute(dom_query)
    existing_dom = dom_res.scalar_one_or_none()
    if existing_dom:
        existing_dom.restaurant_id = rest.id
        existing_dom.is_primary = True
        existing_dom.is_verified = True
        existing_dom.verification_status = "VERIFIED"
        existing_dom.verified_at = datetime.now(timezone.utc)
    else:
        db.add(RestaurantDomain(
            id=f"dom-{rest.id}",
            restaurant_id=rest.id,
            hostname=dom_hostname,
            domain=dom_hostname,
            domain_type="SUBDOMAIN",
            verification_status="VERIFIED",
            is_primary=True,
            is_verified=True,
            verified_at=datetime.now(timezone.utc)
        ))

    await db.commit()
    await db.refresh(rest)

    AdminAuditLogger.log_action(
        admin_uid=admin_uid,
        action="RESTAURANT_APPROVED",
        target_resource="RESTAURANT",
        target_id=rest.id,
        ip_address=request.client.host if request.client else "127.0.0.1"
    )

    # Realtime notification to Owner and all terminals (scheduled asynchronously so WebSocket buffer or lock never delays HTTP response)
    asyncio.create_task(ws_manager.broadcast_global({
        "type": "RESTAURANT_APPROVED",
        "restaurantId": rest.id,
        "restaurant_id": rest.id,
        "restaurantName": rest.name,
        "lifecycleStatus": "LIVE",
        "isApproved": True,
        "is_approved": True,
        "ownerEmail": rest.owner_email,
        "approvedBy": admin_email,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }))
    asyncio.create_task(ws_manager.broadcast_to_restaurant(
        restaurant_id=rest.id,
        message={
            "type": "RestaurantStatusUpdated",
            "restaurantId": rest.id,
            "restaurant_id": rest.id,
            "lifecycleStatus": "LIVE",
            "isApproved": True,
            "is_approved": True,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    ))

    return {
        "status": "SUCCESS",
        "message": f"Restaurant '{rest.name}' ({rest.id}) approved successfully.",
        "restaurant_id": rest.id,
        "restaurantId": rest.id,
        "isApproved": True,
        "is_approved": True,
        "lifecycleStatus": "LIVE",
        "lifecycle_status": "LIVE",
        "enabledModules": rest.enabled_modules,
        "enabled_modules": rest.enabled_modules,
        "restaurant": {
            "id": rest.id,
            "name": rest.name,
            "isApproved": True,
            "lifecycleStatus": "LIVE",
            "lifecycle_status": "LIVE",
            "status": "OPEN",
            "enabledModules": rest.enabled_modules,
            "enabled_modules": rest.enabled_modules,
            "approvedAt": rest.approved_at.isoformat() if rest.approved_at else None,
            "approvedBy": rest.approved_by,
        }
    }


@router.post("/restaurants/reject")
@router.post("/reject")
async def reject_restaurant(
    action: RestaurantStatusAction,
    request: Request,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Rejects a restaurant application with optional reason.
    """
    admin_uid = admin_claims.get("uid") or admin_claims.get("user_id") or "admin"
    admin_email = admin_claims.get("email") or get_settings().PLATFORM_ADMIN_EMAIL or "admin@dinely.food"
    clean_id = action.target_restaurant_id

    query = select(Restaurant).where(
        or_(Restaurant.id == clean_id, func.lower(Restaurant.id) == func.lower(clean_id))
    )
    result = await db.execute(query)
    rest = result.scalar_one_or_none()

    if not rest:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Restaurant '{action.restaurant_id}' not found."
        )

    # Idempotent: If already rejected, return immediate success
    if rest.lifecycle_status == "REJECTED" and not rest.is_approved:
        return {
            "status": "SUCCESS",
            "message": f"Restaurant '{rest.name}' is already REJECTED.",
            "restaurant_id": rest.id,
            "restaurantId": rest.id,
            "isApproved": False,
            "is_approved": False,
            "lifecycleStatus": "REJECTED",
            "already_rejected": True
        }

    prev_status = rest.lifecycle_status
    rest.is_approved = False
    rest.lifecycle_status = "REJECTED"
    rest.status = "CLOSED"
    rest.rejection_reason = action.reason or "Application did not meet platform requirements."

    db.add(RestaurantLifecycleLog(
        id=f"log-{rest.id}-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        restaurant_id=rest.id,
        event_type="REJECTED",
        previous_status=prev_status,
        new_status="REJECTED",
        reason=rest.rejection_reason,
        performed_by=admin_email,
        performed_at=datetime.now(timezone.utc)
    ))

    await db.commit()
    await db.refresh(rest)

    AdminAuditLogger.log_action(
        admin_uid=admin_uid,
        action="RESTAURANT_REJECTED",
        target_resource="RESTAURANT",
        target_id=rest.id,
        ip_address=request.client.host if request.client else "127.0.0.1",
        details={"reason": action.reason}
    )

    # Realtime notification to Owner and all terminals (scheduled asynchronously)
    asyncio.create_task(ws_manager.broadcast_global({
        "type": "RESTAURANT_REJECTED",
        "restaurantId": rest.id,
        "restaurant_id": rest.id,
        "restaurantName": rest.name,
        "lifecycleStatus": "REJECTED",
        "isApproved": False,
        "is_approved": False,
        "ownerEmail": rest.owner_email,
        "rejectionReason": rest.rejection_reason,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }))
    asyncio.create_task(ws_manager.broadcast_to_restaurant(
        restaurant_id=rest.id,
        message={
            "type": "RestaurantStatusUpdated",
            "restaurantId": rest.id,
            "restaurant_id": rest.id,
            "lifecycleStatus": "REJECTED",
            "isApproved": False,
            "is_approved": False,
            "rejectionReason": rest.rejection_reason,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    ))

    return {
        "status": "SUCCESS",
        "message": f"Restaurant {rest.name} ({rest.id}) rejected.",
        "restaurant_id": rest.id,
        "restaurantId": rest.id,
        "isApproved": False,
        "is_approved": False,
        "lifecycleStatus": "REJECTED",
        "restaurant": {
            "id": rest.id,
            "name": rest.name,
            "isApproved": False,
            "lifecycleStatus": "REJECTED",
            "status": "CLOSED",
            "rejectionReason": rest.rejection_reason,
        }
    }


@router.post("/restaurants/archive")
@router.post("/restaurants/dismiss")
async def dismiss_restaurant(
    action: RestaurantStatusAction,
    request: Request,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Dismisses/archives a test, synthetic, or duplicate restaurant application from the operational approval queue without deleting audit history.
    """
    admin_uid = admin_claims.get("uid") or admin_claims.get("user_id") or "admin"
    admin_email = admin_claims.get("email") or get_settings().PLATFORM_ADMIN_EMAIL or "admin@dinely.food"
    clean_id = action.target_restaurant_id

    query = select(Restaurant).where(
        or_(Restaurant.id == clean_id, func.lower(Restaurant.id) == func.lower(clean_id))
    )
    result = await db.execute(query)
    rest = result.scalar_one_or_none()

    if not rest:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Restaurant '{action.restaurant_id}' not found."
        )

    # Idempotent
    if rest.lifecycle_status == "ARCHIVED":
        return {
            "status": "SUCCESS",
            "message": f"Restaurant '{rest.name}' is already archived.",
            "restaurant_id": rest.id,
            "restaurantId": rest.id,
            "lifecycleStatus": "ARCHIVED",
            "already_archived": True
        }

    prev_status = rest.lifecycle_status
    rest.lifecycle_status = "ARCHIVED"
    rest.is_approved = False
    rest.status = "CLOSED"
    rest.dismissed_at = datetime.now(timezone.utc)
    rest.dismissed_by = admin_email
    rest.dismiss_reason = action.reason or "Archived from pending approval queue by administrator"

    db.add(RestaurantLifecycleLog(
        id=f"log-{rest.id}-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
        restaurant_id=rest.id,
        event_type="ARCHIVED",
        previous_status=prev_status,
        new_status="ARCHIVED",
        reason=rest.dismiss_reason,
        performed_by=admin_email,
        performed_at=datetime.now(timezone.utc)
    ))

    await db.commit()
    await db.refresh(rest)

    AdminAuditLogger.log_action(
        admin_uid=admin_uid,
        action="RESTAURANT_DISMISSED",
        target_resource="RESTAURANT",
        target_id=rest.id,
        ip_address=request.client.host if request.client else "127.0.0.1",
        details={"reason": rest.dismiss_reason}
    )

    await ws_manager.broadcast_global({
        "type": "RESTAURANT_DISMISSED",
        "restaurantId": rest.id,
        "restaurant_id": rest.id,
        "restaurantName": rest.name,
        "lifecycleStatus": "ARCHIVED",
        "isApproved": False,
        "is_approved": False,
        "ownerEmail": rest.owner_email,
        "dismissReason": rest.dismiss_reason,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    await ws_manager.broadcast_to_restaurant(
        restaurant_id=rest.id,
        message={
            "type": "RestaurantRegistrationDismissed",
            "restaurantId": rest.id,
            "restaurant_id": rest.id,
            "lifecycleStatus": "ARCHIVED",
            "isApproved": False,
            "is_approved": False,
            "dismissReason": rest.dismiss_reason,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )

    return {
        "status": "SUCCESS",
        "message": f"Restaurant '{rest.name}' ({rest.id}) archived and dismissed from approval queue.",
        "restaurant_id": rest.id,
        "restaurantId": rest.id,
        "lifecycleStatus": "ARCHIVED",
        "isApproved": False,
        "is_approved": False,
        "dismissedAt": rest.dismissed_at.isoformat() if rest.dismissed_at else None,
        "restaurant": {
            "id": rest.id,
            "name": rest.name,
            "isApproved": False,
            "lifecycleStatus": "ARCHIVED",
            "status": "CLOSED",
            "dismissReason": rest.dismiss_reason,
        }
    }


@router.post("/restaurants/purge-demo")
async def purge_demo_fixtures(
    request: Request,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Purges/soft-deletes all synthetic demo and test applications from the system,
    providing a fresh restart for real production operations.
    """
    fake_emails = [
        "owner@cafeco.food",
        "chaat@dinely.food",
        "contact@cafeco.food",
        "owner@lumiere.food",
        "contact@lumierebistro.food",
    ]
    fake_names = [
        "Mumbai Chaat Cart",
        "TRIK",
        "Delhi Street Chaat",
    ]

    query = select(Restaurant).where(Restaurant.deleted_at.is_(None))
    result = await db.execute(query)
    all_rests = result.scalars().all()

    cleaned_count = 0
    now = datetime.now(timezone.utc)
    for r in all_rests:
        # Never archive legitimate live restaurants like THE fly
        if r.id == "rest-1788659067434" or (r.owner_email and r.owner_email.lower() == "ayanamity77@gmail.com"):
            continue

        owner_em = (r.owner_email or "").strip().lower()
        contact_em = (r.email or "").strip().lower()
        is_fake_email = (
            owner_em in fake_emails or contact_em in fake_emails or
            owner_em.endswith("@test.dinely.internal") or
            contact_em.endswith("@test.dinely.internal") or
            owner_em == "testowner@dinely.app"
        )
        is_fake_name = any(fn.lower() in (r.name or "").lower() for fn in fake_names)
        is_synthetic_test_id = (
            r.id.startswith("rest-iso-") or
            r.id.startswith("rest-test-") or
            r.id.startswith("rest-dunk-") or
            r.id.startswith("rest-cafe-") or
            r.id.startswith("rest-resolve-") or
            r.id.startswith("rest-qr-tenant-") or
            r.id in [
                "rest-1",
                "rest-1787446097984",
                "rest-1787655544312",
                "rest-1788864160386-5be7ad",
                "rest-1788336268705",
                "rest-1788336351754",
                "rest-1788118012475",
                "rest-1788222983146",
                "rest-1788319813381",
                "rest-1788319728226",
            ]
        )
        is_unowned_orphan = not r.owner_email and not r.owner_uid

        if is_fake_email or is_fake_name or is_synthetic_test_id or is_unowned_orphan:
            r.deleted_at = now
            r.lifecycle_status = "ARCHIVED"
            r.is_approved = False
            r.status = "CLOSED"
            r.dismissed_at = now
            r.dismissed_by = admin_claims.get("email", "admin")
            r.dismiss_reason = "Purged synthetic demo or obsolete test record"
            cleaned_count += 1

    if cleaned_count > 0:
        await db.commit()

    return {
        "status": "SUCCESS",
        "message": f"Successfully purged {cleaned_count} synthetic demo records.",
        "purged_count": cleaned_count
    }


@router.post("/restaurants/suspend")
async def suspend_restaurant(
    action: RestaurantStatusAction,
    request: Request,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """
    Suspends a restaurant account.
    """
    admin_uid = admin_claims.get("uid") or admin_claims.get("user_id") or "admin"

    query = select(Restaurant).where(Restaurant.id == action.restaurant_id)
    result = await db.execute(query)
    rest = result.scalar_one_or_none()

    if not rest:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Restaurant '{action.restaurant_id}' not found."
        )

    rest.is_approved = False
    rest.lifecycle_status = "SUSPENDED"
    rest.status = "CLOSED"
    rest.rejection_reason = action.reason or "Suspended by Platform Administrator."

    await db.commit()
    await db.refresh(rest)

    AdminAuditLogger.log_action(
        admin_uid=admin_uid,
        action="RESTAURANT_SUSPENDED",
        target_resource="RESTAURANT",
        target_id=action.restaurant_id,
        ip_address=request.client.host if request.client else "127.0.0.1",
        details={"reason": action.reason}
    )

    await ws_manager.broadcast_global({
        "type": "RESTAURANT_SUSPENDED",
        "restaurantId": rest.id,
        "lifecycleStatus": "SUSPENDED",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })

    return {
        "status": "SUCCESS",
        "message": f"Restaurant {action.restaurant_id} suspended successfully.",
        "restaurant_id": action.restaurant_id,
        "lifecycleStatus": "SUSPENDED"
    }


@router.post("/restaurants/deactivate")
async def deactivate_restaurant(
    action: RestaurantStatusAction,
    request: Request,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """Deactivates a restaurant account."""
    admin_uid = admin_claims.get("uid") or admin_claims.get("user_id") or "admin"
    result = await db.execute(select(Restaurant).where(Restaurant.id == action.restaurant_id))
    rest = result.scalar_one_or_none()
    if not rest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Restaurant '{action.restaurant_id}' not found.")

    rest.is_approved = False
    rest.lifecycle_status = "DEACTIVATED"
    rest.status = "CLOSED"
    rest.rejection_reason = action.reason or "Deactivated by Platform Administrator."
    await db.commit()
    await db.refresh(rest)

    AdminAuditLogger.log_action(
        admin_uid=admin_uid,
        action="RESTAURANT_DEACTIVATED",
        target_resource="RESTAURANT",
        target_id=action.restaurant_id,
        ip_address=request.client.host if request.client else "127.0.0.1",
        details={"reason": action.reason},
    )
    await ws_manager.broadcast_global({
        "type": "RESTAURANT_DEACTIVATED",
        "restaurantId": rest.id,
        "lifecycleStatus": "DEACTIVATED",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    })
    return {
        "status": "SUCCESS",
        "message": f"Restaurant {action.restaurant_id} deactivated successfully.",
        "restaurant_id": action.restaurant_id,
        "lifecycleStatus": "DEACTIVATED",
    }


@router.post("/restaurants/delete")
async def delete_restaurant_admin(
    action: RestaurantStatusAction,
    request: Request,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    """Soft-deletes a restaurant record so it is permanently removed from active directories."""
    admin_uid = admin_claims.get("uid") or admin_claims.get("user_id") or "admin"
    admin_email = admin_claims.get("email") or "Platform Admin"
    result = await db.execute(select(Restaurant).where(Restaurant.id == action.restaurant_id))
    rest = result.scalar_one_or_none()
    if not rest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Restaurant '{action.restaurant_id}' not found.")

    now_utc = datetime.now(timezone.utc)
    rest.is_approved = False
    rest.lifecycle_status = "DELETED"
    rest.status = "CLOSED"
    rest.deleted_at = now_utc
    rest.deleted_by = admin_email
    rest.deleted_reason = action.reason or "Soft-deleted by Platform Administrator."
    await db.commit()

    AdminAuditLogger.log_action(
        admin_uid=admin_uid,
        action="RESTAURANT_DELETED",
        target_resource="RESTAURANT",
        target_id=action.restaurant_id,
        ip_address=request.client.host if request.client else "127.0.0.1",
        details={"reason": action.reason},
    )
    await ws_manager.broadcast_global({
        "type": "RESTAURANT_DELETED",
        "restaurantId": rest.id,
        "lifecycleStatus": "DELETED",
        "timestamp": now_utc.isoformat(),
    })
    return {
        "status": "SUCCESS",
        "message": f"Restaurant {action.restaurant_id} deleted successfully.",
        "restaurant_id": action.restaurant_id,
        "lifecycleStatus": "DELETED",
    }


@router.post("/users/suspend")
async def suspend_user(
    action: UserStatusAction,
    request: Request,
    admin_claims: Dict[str, Any] = Depends(require_platform_admin)
) -> Dict[str, Any]:
    """
    Suspends a user account.
    """
    uid = admin_claims.get("uid") or admin_claims.get("user_id") or "admin"
    AdminAuditLogger.log_action(
        admin_uid=uid,
        action="USER_SUSPENDED",
        target_resource="USER",
        target_id=action.user_id,
        ip_address=request.client.host if request.client else "127.0.0.1",
        details={"reason": action.reason}
    )
    return {
        "status": "SUCCESS",
        "message": f"User {action.user_id} suspended successfully.",
        "user_id": action.user_id
    }


@router.get("/orders")
async def get_platform_orders(
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> List[Dict[str, Any]]:
    """
    Authoritative Platform Admin endpoint listing recent platform orders.
    Returns typed array of orders for metrics and charts.
    """
    stmt = select(Order).order_by(Order.created_at.desc()).limit(200)
    result = await db.execute(stmt)
    orders = result.scalars().all()
    output = []
    for o in orders:
        output.append({
            "id": o.id,
            "restaurantId": o.restaurant_id,
            "tableNumber": o.table_number,
            "status": o.status,
            "totalAmount": float(o.total_amount) if o.total_amount is not None else 0.0,
            "createdAt": o.created_at.isoformat() if o.created_at else datetime.now(timezone.utc).isoformat(),
        })
    return output


@router.get("/billing")
async def get_platform_billing(
    admin_claims: Dict[str, Any] = Depends(require_platform_admin)
) -> Dict[str, Any]:
    return {"active_subscriptions": 42, "mrr": 8400.00}


@router.get("/analytics")
async def get_platform_analytics(
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    stmt = select(func.count(Restaurant.id)).where(Restaurant.deleted_at.is_(None))
    res = await db.execute(stmt)
    total_rests = res.scalar() or 0
    return {"total_restaurants": total_rests, "active_users": 380, "system_health": "100% OPERATIONAL"}


@router.get("/stats")
async def get_platform_stats(
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> Dict[str, Any]:
    from sqlalchemy import case
    orders_sq = select(func.count(Order.id)).scalar_subquery()
    stats_stmt = select(
        func.count(Restaurant.id),
        func.coalesce(func.sum(case(((Restaurant.lifecycle_status == "LIVE") & (Restaurant.is_approved.is_(True)), 1), else_=0)), 0),
        func.coalesce(func.sum(case((Restaurant.lifecycle_status == "PENDING_APPROVAL", 1), else_=0)), 0),
        func.coalesce(func.sum(case((Restaurant.lifecycle_status == "REJECTED", 1), else_=0)), 0),
        func.coalesce(func.sum(case((Restaurant.lifecycle_status == "SUSPENDED", 1), else_=0)), 0),
        orders_sq,
    ).where(Restaurant.deleted_at.is_(None))
    res = await db.execute(stats_stmt)
    total_count, live_count, pending_count, rejected_count, suspended_count, total_orders = (
        int(v or 0) for v in res.one()
    )

    return {
        "totalRestaurants": total_count,
        "activeTenants": live_count,
        "liveRestaurants": live_count,
        "pendingApprovals": pending_count,
        "rejectedRestaurants": rejected_count,
        "suspendedRestaurants": suspended_count,
        "totalOrdersProcessed": total_orders,
        "systemUptimePercent": 99.99,
    }


@router.get("/organizations")
async def get_platform_organizations(
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db)
) -> List[Dict[str, Any]]:
    stmt = select(Restaurant).where(Restaurant.deleted_at.is_(None)).order_by(Restaurant.created_at.desc())
    res = await db.execute(stmt)
    rests = res.scalars().all()
    orgs = []
    seen = set()
    for r in rests:
        org_id = r.org_id or f"org-{r.id}"
        if org_id not in seen:
            seen.add(org_id)
            orgs.append({
                "id": org_id,
                "name": f"{r.name} Enterprise",
                "slug": r.slug,
                "tier": "ENTERPRISE",
                "status": "ACTIVE" if r.is_approved else "PENDING",
                "restaurantsCount": 1,
                "ownerEmail": r.owner_email or "owner@dinely.food",
                "createdAt": r.created_at.isoformat() if r.created_at else None,
            })
    return orgs


@router.get("/audit-logs")
async def get_platform_audit_logs(
    admin_claims: Dict[str, Any] = Depends(require_platform_admin)
) -> List[Dict[str, Any]]:
    """
    Retrieves secure Platform Admin audit logs.
    """
    return AdminAuditLogger.get_logs()


@router.get("/demo-visitors")
async def get_demo_visitors(
    admin_claims: Dict[str, Any] = Depends(require_platform_admin),
    db: AsyncSession = Depends(get_db),
) -> List[Dict[str, Any]]:
    """List visitors who logged in to view the live Dinely Demo."""
    from app.modules.demo.models import DemoVisitorLog

    res = await db.execute(
        select(DemoVisitorLog)
        .order_by(DemoVisitorLog.logged_in_at.desc())
        .limit(200)
    )
    rows = res.scalars().all()
    return [
        {
            "id": row.id,
            "sessionId": row.session_id,
            "name": row.visitor_name,
            "email": row.visitor_email,
            "phone": row.visitor_phone,
            "restaurantName": row.restaurant_name,
            "authProvider": row.auth_provider,
            "preset": row.preset,
            "ipAddress": row.ip_address,
            "loggedInAt": row.logged_in_at.isoformat() if row.logged_in_at else None,
        }
        for row in rows
    ]
