import uuid
import re
import asyncio
from typing import Optional, List
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from starlette.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.core.database.connection import get_db
from app.core.security.tenant_auth import require_tenant_owner_or_admin, require_tenant_menu_manager, CallerContext
from app.modules.menu.models import MenuCategory, MenuItem
from app.modules.restaurants.models import Restaurant
from app.modules.websocket.manager import ws_manager

router = APIRouter()


async def _is_wedding_event(db: AsyncSession, restaurant_id: str) -> bool:
    """Return True when the target tenant is a complimentary WEDDING_EVENT venue."""
    res = await db.execute(select(Restaurant.business_type).where(Restaurant.id == restaurant_id))
    return res.scalar_one_or_none() == "WEDDING_EVENT"


class CreateMenuItemSchema(BaseModel):
    id: Optional[str] = None
    categoryId: Optional[str] = None
    category: Optional[str] = None
    categoryName: Optional[str] = None
    name: str
    description: Optional[str] = ""
    price: float = Field(0.0, ge=0, description="Menu item price (0 allowed for WEDDING_EVENT)")
    imageUrl: Optional[str] = None
    image: Optional[str] = None
    isAvailable: Optional[bool] = True
    isVegetarian: Optional[bool] = True
    targetDestination: Optional[str] = "KITCHEN"
    isAlcoholic: Optional[bool] = False
    dietaryType: Optional[str] = None
    prepTimeMinutes: Optional[int] = 15
    preparationTimeMinutes: Optional[int] = None
    stockQuantity: Optional[int] = None
    stock_quantity: Optional[int] = None
    trackInventory: Optional[bool] = None
    track_inventory: Optional[bool] = None

class UpdateMenuItemSchema(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    price: Optional[float] = Field(None, ge=0, description="Menu item price (0 allowed for WEDDING_EVENT)")
    imageUrl: Optional[str] = None
    image: Optional[str] = None
    categoryId: Optional[str] = None
    category: Optional[str] = None
    categoryName: Optional[str] = None
    isAvailable: Optional[bool] = None
    isVegetarian: Optional[bool] = None
    targetDestination: Optional[str] = None
    isAlcoholic: Optional[bool] = None
    dietaryType: Optional[str] = None
    prepTimeMinutes: Optional[int] = None
    preparationTimeMinutes: Optional[int] = None
    stockQuantity: Optional[int] = None
    stock_quantity: Optional[int] = None
    trackInventory: Optional[bool] = None
    track_inventory: Optional[bool] = None

def format_menu_item_response(item: MenuItem) -> dict:
    stock_val = getattr(item, "stock_quantity", None)
    track_val = bool(getattr(item, "track_inventory", False))
    dest = (getattr(item, "target_destination", None) or "").upper()
    name_lower = (item.name or "").lower()
    is_hookah = dest == "HOOKAH" or (dest not in ("KITCHEN", "BAR") and ("shisha" in name_lower or "hookah" in name_lower))

    # Hookah products are strictly non-food items: omit veg / non-veg dietary classifications
    is_veg_val = None if is_hookah else item.is_vegetarian
    dietary_val = None if is_hookah else item.dietary_type

    return {
        "id": item.id,
        "restaurant_id": item.restaurant_id,
        "restaurantId": item.restaurant_id,
        "category_id": item.category_id,
        "categoryId": item.category_id,
        "name": item.name,
        "description": item.description or "",
        "price": item.price,
        "image_url": item.image_url,
        "imageUrl": item.image_url,
        "is_available": item.is_available,
        "isAvailable": item.is_available,
        "is_vegetarian": is_veg_val,
        "isVegetarian": is_veg_val,
        "dietary_type": dietary_val,
        "dietaryType": dietary_val,
        "target_destination": "HOOKAH" if is_hookah else item.target_destination,
        "targetDestination": "HOOKAH" if is_hookah else item.target_destination,
        "is_alcoholic": item.is_alcoholic,
        "isAlcoholic": item.is_alcoholic,
        "preparation_time_minutes": item.preparation_time_minutes,
        "prepTimeMinutes": item.preparation_time_minutes,
        "stock_quantity": stock_val,
        "stockQuantity": stock_val,
        "track_inventory": track_val,
        "trackInventory": track_val,
    }

from app.core.tenant.resolver import resolve_canonical_restaurant_id

class CreateCategorySchema(BaseModel):
    id: Optional[str] = None
    name: str
    sortOrder: Optional[int] = 1

@router.get("/{restaurant_id}/categories")
async def get_categories(restaurant_id: str, db: AsyncSession = Depends(get_db)):
    """
    Read-only retrieval of categories for a restaurant.
    Strictly idempotent; never inserts synthetic records on GET.
    Resolves both slug and UUID to canonical restaurant ID.
    """
    try:
        canonical_id = await resolve_canonical_restaurant_id(restaurant_id, db)
    except HTTPException:
        canonical_id = restaurant_id

    query = select(MenuCategory).where(MenuCategory.restaurant_id == canonical_id).order_by(MenuCategory.sort_order)
    result = await db.execute(query)
    cats = result.scalars().all()
    return cats

@router.post("/{restaurant_id}/categories", status_code=status.HTTP_201_CREATED)
async def create_category(
    restaurant_id: str,
    payload: CreateCategorySchema,
    caller: CallerContext = Depends(require_tenant_menu_manager),
    db: AsyncSession = Depends(get_db)
):
    target_rest_id = caller.restaurant_id or restaurant_id
    cat_id = payload.id or f"cat-{target_rest_id}-{payload.name.lower().replace(' ', '_')}"
    new_cat = MenuCategory(
        id=cat_id,
        restaurant_id=target_rest_id,
        name=payload.name,
        sort_order=payload.sortOrder or 1,
        is_enabled=True,
    )
    db.add(new_cat)
    await db.commit()
    await db.refresh(new_cat)
    invalidate_menu_cache(target_rest_id, restaurant_id)
    return new_cat

import time

_MENU_CACHE: dict = {}
_MENU_CACHE_TTL: float = 60.0  # 60s memory burst cache with immediate mutation invalidation

def invalidate_menu_cache(*identifiers: Optional[str]):
    global _MENU_CACHE
    if not identifiers or not any(identifiers):
        _MENU_CACHE.clear()
        return
    for ident in identifiers:
        if not ident:
            continue
        ident_str = str(ident).strip().lower()
        to_del = [k for k in list(_MENU_CACHE.keys()) if k.lower() == ident_str or ident_str in k.lower() or k.lower() in ident_str]
        for k in to_del:
            _MENU_CACHE.pop(k, None)

@router.get("/{restaurant_id}/menu")
async def get_menu(restaurant_id: str, db: AsyncSession = Depends(get_db)):
    """
    Read-only retrieval of menu items and categories.
    Strictly idempotent; returns empty lists if empty without writing to database.
    Resolves both slug and UUID to canonical restaurant ID before cache evaluation.
    No-cache headers ensure clients and CDN always receive authoritative live menu data.
    """
    now_t = time.time()
    cache_headers = {
        "Cache-Control": "no-cache, no-store, must-revalidate, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0",
        "Vary": "Accept-Encoding"
    }

    # 1. Resolve canonical restaurant ID first so slugs and IDs map to the same cache entry
    try:
        canonical_id = await resolve_canonical_restaurant_id(restaurant_id, db)
    except HTTPException:
        canonical_id = restaurant_id

    # 2. Check canonical cache entry
    if canonical_id in _MENU_CACHE:
        cached_ts, cached_menu = _MENU_CACHE[canonical_id]
        if now_t - cached_ts < _MENU_CACHE_TTL:
            return JSONResponse(content=cached_menu, headers=cache_headers)

    query_cats = select(MenuCategory).where(MenuCategory.restaurant_id == canonical_id).order_by(MenuCategory.sort_order)
    res_cats = await db.execute(query_cats)
    categories = res_cats.scalars().all()

    query_items = select(MenuItem).where(
        (MenuItem.restaurant_id == canonical_id) & (MenuItem.deleted_at == None)
    ).limit(500)
    res_items = await db.execute(query_items)
    items = res_items.scalars().all()

    formatted_items = [format_menu_item_response(item) for item in items]

    formatted_cats = [
        {
            "id": c.id,
            "restaurant_id": c.restaurant_id,
            "restaurantId": c.restaurant_id,
            "name": c.name,
            "sort_order": c.sort_order,
            "sortOrder": c.sort_order,
            "is_enabled": c.is_enabled,
            "isEnabled": c.is_enabled,
        }
        for c in categories
    ]

    resp_data = {
        "categories": formatted_cats,
        "items": formatted_items
    }
    _MENU_CACHE[canonical_id] = (now_t, resp_data)
    if restaurant_id != canonical_id:
        _MENU_CACHE[restaurant_id] = (now_t, resp_data)
    return JSONResponse(content=resp_data, headers=cache_headers)

KNOWN_CATEGORY_MAP = {
    "cat-starters": "Starters & Appetizers",
    "cat-mains": "Main Course",
    "cat-burgers": "Gourmet Burgers",
    "cat-pizza": "Wood-Fired Pizza",
    "cat-desserts": "Desserts & Sweets",
    "starters": "Starters & Appetizers",
    "starters & appetizers": "Starters & Appetizers",
    "appetizers": "Starters & Appetizers",
    "main course": "Main Course",
    "mains": "Main Course",
    "biryani": "Biryani & Rice",
    "biryani & rice": "Biryani & Rice",
    "rice": "Biryani & Rice",
    "breads": "Breads & Naans",
    "breads & naans": "Breads & Naans",
    "naans": "Breads & Naans",
    "desserts": "Desserts & Sweets",
    "desserts & sweets": "Desserts & Sweets",
    "sweets": "Desserts & Sweets",
    "beverages": "Beverages & Drinks",
    "beverages & drinks": "Beverages & Drinks",
    "drinks": "Beverages & Drinks",
}

@router.post("/{restaurant_id}/menu", status_code=status.HTTP_201_CREATED)
async def create_menu_item(
    restaurant_id: str,
    payload: CreateMenuItemSchema,
    caller: CallerContext = Depends(require_tenant_menu_manager),
    db: AsyncSession = Depends(get_db)
):
    target_rest_id = caller.restaurant_id or restaurant_id
    raw_cat_input = (payload.categoryId or payload.category or payload.categoryName or "").strip()

    # Category Resolution: Support ID, Exact Name, Case-Insensitive Name, and Aliases
    cat_obj = None
    if raw_cat_input:
        # 1. Direct ID or exact / case-insensitive name match
        query_cat = select(MenuCategory).where(
            (MenuCategory.restaurant_id == target_rest_id) &
            ((MenuCategory.id == raw_cat_input) | (func.lower(MenuCategory.name) == raw_cat_input.lower()))
        )
        res_cat = await db.execute(query_cat)
        cat_obj = res_cat.scalars().first()

        # 2. Known category alias mapping match
        if not cat_obj and raw_cat_input.lower() in KNOWN_CATEGORY_MAP:
            mapped_name = KNOWN_CATEGORY_MAP[raw_cat_input.lower()]
            query_mapped = select(MenuCategory).where(
                (MenuCategory.restaurant_id == target_rest_id) &
                (func.lower(MenuCategory.name) == mapped_name.lower())
            )
            res_mapped = await db.execute(query_mapped)
            cat_obj = res_mapped.scalars().first()

    # 3. If category still doesn't exist, auto-create it with requested or mapped title
    if not cat_obj:
        if raw_cat_input:
            category_title = KNOWN_CATEGORY_MAP.get(raw_cat_input.lower(), raw_cat_input)
            sanitized_suffix = category_title.lower().replace(" ", "_").replace("&", "and").replace("/", "_")
            new_cat_id = f"cat-{target_rest_id}-{sanitized_suffix}"
            id_chk = await db.execute(select(MenuCategory).where(MenuCategory.id == new_cat_id))
            if id_chk.scalars().first():
                new_cat_id = f"{new_cat_id}-{uuid.uuid4().hex[:4]}"

            sort_res = await db.execute(select(func.max(MenuCategory.sort_order)).where(MenuCategory.restaurant_id == target_rest_id))
            cur_max = sort_res.scalar() or 0

            cat_obj = MenuCategory(
                id=new_cat_id,
                restaurant_id=target_rest_id,
                name=category_title,
                sort_order=cur_max + 1,
                is_enabled=True,
            )
            db.add(cat_obj)
            await db.flush()
        else:
            query_first = select(MenuCategory).where(MenuCategory.restaurant_id == target_rest_id).order_by(MenuCategory.sort_order)
            res_first = await db.execute(query_first)
            cat_obj = res_first.scalars().first()
            if not cat_obj:
                new_cat_id = f"cat-{target_rest_id}-main_course"
                cat_obj = MenuCategory(
                    id=new_cat_id,
                    restaurant_id=target_rest_id,
                    name="Main Course",
                    sort_order=1,
                    is_enabled=True,
                )
                db.add(cat_obj)
                await db.flush()

    target_category_id = cat_obj.id

    now_utc = datetime.now(timezone.utc)
    item_id = payload.id or f"item-{target_rest_id}-{int(now_utc.timestamp() * 1000)}-{uuid.uuid4().hex[:6]}"
    img = payload.imageUrl or payload.image or None

    # Strict explicit routing only: item destination is NOT decided by arbitrary name substrings
    dest = (payload.targetDestination or "KITCHEN").upper()
    if dest not in ["KITCHEN", "BAR", "HOOKAH"]:
        dest = "KITCHEN"

    is_veg = payload.isVegetarian if payload.isVegetarian is not None else True
    diet_type = payload.dietaryType or ("VEG" if is_veg else "NON_VEG")
    is_alc = payload.isAlcoholic or (dest == "BAR")
    prep_time = payload.preparationTimeMinutes or payload.prepTimeMinutes or 15

    is_wedding = await _is_wedding_event(db, target_rest_id)
    if payload.price is None or (not is_wedding and float(payload.price) <= 0.0) or float(payload.price) < 0.0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Menu item price must be greater than zero."
        )

    stock_q = payload.stockQuantity if payload.stockQuantity is not None else payload.stock_quantity
    track_inv = payload.trackInventory if payload.trackInventory is not None else (payload.track_inventory if payload.track_inventory is not None else (stock_q is not None))

    new_item = MenuItem(
        id=item_id,
        restaurant_id=target_rest_id,
        category_id=target_category_id,
        name=payload.name,
        description=payload.description or "",
        price=float(payload.price),
        image_url=img,
        is_available=payload.isAvailable if payload.isAvailable is not None else (stock_q > 0 if stock_q is not None else True),
        is_vegetarian=is_veg,
        dietary_type=diet_type,
        target_destination=dest,
        is_alcoholic=is_alc,
        preparation_time_minutes=prep_time,
        stock_quantity=stock_q,
        track_inventory=track_inv,
    )
    db.add(new_item)
    await db.commit()
    await db.refresh(new_item)
    invalidate_menu_cache(target_rest_id, restaurant_id)

    resp_dict = format_menu_item_response(new_item)
    resp_dict["category_name"] = cat_obj.name
    resp_dict["categoryName"] = cat_obj.name

    try:
        await ws_manager.broadcast_event(
            restaurant_id=target_rest_id,
            event_type="menu_item_created",
            payload={
                "menuItemId": new_item.id,
                "restaurantId": target_rest_id,
                "name": new_item.name,
                "price": new_item.price,
                "targetDestination": new_item.target_destination,
            },
            target_audience=["WAITER", "KITCHEN", "BAR", "HOOKAH", "CUSTOMER", "OWNER"],
        )
    except Exception as ws_err:
        print("[WS_BROADCAST_NOTICE] menu_item_created:", ws_err)

    return resp_dict

@router.put("/{restaurant_id}/menu/{item_id}")
async def update_menu_item(
    restaurant_id: str,
    item_id: str,
    payload: UpdateMenuItemSchema,
    caller: CallerContext = Depends(require_tenant_menu_manager),
    db: AsyncSession = Depends(get_db)
):
    target_rest_id = caller.restaurant_id or restaurant_id
    query = select(MenuItem).where(
        (MenuItem.id == item_id) & (MenuItem.restaurant_id == target_rest_id)
    )
    result = await db.execute(query)
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found")

    if payload.name is not None:
        item.name = payload.name
    if payload.description is not None:
        item.description = payload.description
    if payload.price is not None:
        is_wedding = await _is_wedding_event(db, target_rest_id)
        if (not is_wedding and float(payload.price) <= 0.0) or float(payload.price) < 0.0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Menu item price must be greater than zero."
            )
        item.price = float(payload.price)
    raw_cat_upd = (payload.categoryId or payload.category or payload.categoryName or "").strip() if (payload.categoryId or payload.category or payload.categoryName) else None
    if raw_cat_upd:
        query_cat_upd = select(MenuCategory).where(
            (MenuCategory.restaurant_id == target_rest_id) &
            ((MenuCategory.id == raw_cat_upd) | (func.lower(MenuCategory.name) == raw_cat_upd.lower()))
        )
        res_cat_upd = await db.execute(query_cat_upd)
        upd_cat_obj = res_cat_upd.scalars().first()
        if not upd_cat_obj and raw_cat_upd.lower() in KNOWN_CATEGORY_MAP:
            m_name = KNOWN_CATEGORY_MAP[raw_cat_upd.lower()]
            q_m = select(MenuCategory).where(
                (MenuCategory.restaurant_id == target_rest_id) &
                (func.lower(MenuCategory.name) == m_name.lower())
            )
            res_m = await db.execute(q_m)
            upd_cat_obj = res_m.scalars().first()
        if upd_cat_obj:
            item.category_id = upd_cat_obj.id
        else:
            item.category_id = raw_cat_upd
    if payload.imageUrl is not None or payload.image is not None:
        raw_img = payload.imageUrl if payload.imageUrl is not None else payload.image
        item.image_url = raw_img.strip() if (raw_img and raw_img.strip()) else None
    if payload.isAvailable is not None:
        item.is_available = payload.isAvailable
    if payload.isVegetarian is not None:
        item.is_vegetarian = payload.isVegetarian
        item.dietary_type = "VEG" if payload.isVegetarian else "NON_VEG"
    if payload.dietaryType is not None:
        item.dietary_type = payload.dietaryType
    if payload.targetDestination is not None:
        dest_val = payload.targetDestination.upper()
        if dest_val in ["KITCHEN", "BAR", "HOOKAH"]:
            item.target_destination = dest_val
    if payload.isAlcoholic is not None:
        item.is_alcoholic = payload.isAlcoholic
    if payload.preparationTimeMinutes is not None:
        item.preparation_time_minutes = payload.preparationTimeMinutes
    elif payload.prepTimeMinutes is not None:
        item.preparation_time_minutes = payload.prepTimeMinutes
    if payload.stockQuantity is not None or payload.stock_quantity is not None:
        upd_sq = payload.stockQuantity if payload.stockQuantity is not None else payload.stock_quantity
        item.stock_quantity = upd_sq
        item.track_inventory = True
        if upd_sq <= 0 and payload.isAvailable is None:
            item.is_available = False
        elif upd_sq > 0 and payload.isAvailable is None:
            item.is_available = True
    if payload.trackInventory is not None or payload.track_inventory is not None:
        item.track_inventory = bool(payload.trackInventory if payload.trackInventory is not None else payload.track_inventory)

    await db.commit()
    await db.refresh(item)
    invalidate_menu_cache(target_rest_id, restaurant_id)

    resp_dict = format_menu_item_response(item)

    try:
        await ws_manager.broadcast_event(
            restaurant_id=target_rest_id,
            event_type="menu_item_updated",
            payload={
                "menuItemId": item.id,
                "restaurantId": target_rest_id,
                "name": item.name,
                "price": item.price,
                "isAvailable": item.is_available,
                "targetDestination": item.target_destination,
            },
            target_audience=["WAITER", "KITCHEN", "BAR", "HOOKAH", "CUSTOMER", "OWNER"],
        )
    except Exception as ws_err:
        print("[WS_BROADCAST_NOTICE] menu_item_updated:", ws_err)

    return resp_dict

@router.delete("/{restaurant_id}/menu/{item_id}")
async def delete_menu_item(
    restaurant_id: str,
    item_id: str,
    caller: CallerContext = Depends(require_tenant_menu_manager),
    db: AsyncSession = Depends(get_db)
):
    target_rest_id = caller.restaurant_id or restaurant_id
    query = select(MenuItem).where(
        (MenuItem.id == item_id) & (MenuItem.restaurant_id == target_rest_id)
    )
    result = await db.execute(query)
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found")

    await db.delete(item)
    await db.commit()
    invalidate_menu_cache(target_rest_id, restaurant_id)

    try:
        await ws_manager.broadcast_event(
            restaurant_id=target_rest_id,
            event_type="menu_item_deleted",
            payload={"menuItemId": item_id, "restaurantId": target_rest_id},
            target_audience=["WAITER", "KITCHEN", "BAR", "HOOKAH", "CUSTOMER", "OWNER"],
        )
    except Exception as ws_err:
        print("[WS_BROADCAST_NOTICE] menu_item_deleted:", ws_err)

    return {"success": True, "message": "Menu item deleted"}


class ParseMenuTextSchema(BaseModel):
    rawText: str
    stationMode: Optional[str] = "FOOD"


class BulkMenuItemInput(BaseModel):
    name: str
    price: float = Field(0.0, ge=0)
    category: Optional[str] = "Main Course"
    categoryId: Optional[str] = None
    description: Optional[str] = ""
    isVegetarian: Optional[bool] = True
    targetDestination: Optional[str] = "KITCHEN"
    isAvailable: Optional[bool] = True


class BulkCreateMenuItemsSchema(BaseModel):
    items: List[BulkMenuItemInput]


@router.post("/{restaurant_id}/menu/scan-image")
async def scan_menu_photo(
    restaurant_id: str,
    file: UploadFile = File(...),
    station_mode: str = Form("FOOD"),
    caller: CallerContext = Depends(require_tenant_menu_manager),
):
    from app.modules.menu.ocr_service import scan_menu_image

    content = await file.read()
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded image file is empty")
    if len(content) > 12 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Image must be under 12MB")

    try:
        result = await asyncio.to_thread(
            scan_menu_image,
            content,
            file.content_type or "image/jpeg",
            (station_mode or "FOOD").upper(),
        )
        return result
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Could not read menu image: {str(exc)}"
        )


@router.post("/{restaurant_id}/menu/parse-text")
async def parse_menu_raw_text(
    restaurant_id: str,
    payload: ParseMenuTextSchema,
    caller: CallerContext = Depends(require_tenant_menu_manager),
):
    from app.modules.menu.ocr_service import parse_menu_text
    items = parse_menu_text(payload.rawText, station_mode=(payload.stationMode or "FOOD").upper())
    return {"items": items}


@router.post("/{restaurant_id}/menu/bulk", status_code=status.HTTP_201_CREATED)
async def bulk_create_menu_items(
    restaurant_id: str,
    payload: BulkCreateMenuItemsSchema,
    caller: CallerContext = Depends(require_tenant_menu_manager),
    db: AsyncSession = Depends(get_db)
):
    target_rest_id = caller.restaurant_id or restaurant_id
    if not payload.items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No items provided")

    # Pre-load existing categories for this restaurant
    cats_res = await db.execute(select(MenuCategory).where(MenuCategory.restaurant_id == target_rest_id))
    existing_cats = list(cats_res.scalars().all())
    cat_by_lower = {c.name.strip().lower(): c for c in existing_cats if c.name}
    cat_by_id = {c.id: c for c in existing_cats}
    max_sort = max((c.sort_order or 0 for c in existing_cats), default=0)

    created_items = []
    now_utc = datetime.now(timezone.utc)

    for idx, entry in enumerate(payload.items):
        raw_cat = (entry.categoryId or entry.category or "Main Course").strip()
        cat_obj = cat_by_id.get(raw_cat) or cat_by_lower.get(raw_cat.lower())
        if not cat_obj:
            mapped_name = KNOWN_CATEGORY_MAP.get(raw_cat.lower(), raw_cat)
            cat_obj = cat_by_lower.get(mapped_name.lower())
            if not cat_obj:
                max_sort += 1
                sanitized_suffix = re.sub(r"[^a-z0-9_]", "_", mapped_name.lower())[:40]
                new_cat_id = f"cat-{target_rest_id}-{sanitized_suffix}-{uuid.uuid4().hex[:4]}"
                cat_obj = MenuCategory(
                    id=new_cat_id,
                    restaurant_id=target_rest_id,
                    name=mapped_name,
                    sort_order=max_sort,
                    is_enabled=True,
                )
                db.add(cat_obj)
                await db.flush()
                cat_by_lower[mapped_name.lower()] = cat_obj
                cat_by_id[cat_obj.id] = cat_obj

        dest = (entry.targetDestination or "KITCHEN").upper()
        if dest not in ("KITCHEN", "BAR", "HOOKAH"):
            dest = "KITCHEN"

        item_id = f"item-{target_rest_id}-{int(now_utc.timestamp() * 1000)}-{idx}-{uuid.uuid4().hex[:4]}"
        new_item = MenuItem(
            id=item_id,
            restaurant_id=target_rest_id,
            category_id=cat_obj.id,
            name=entry.name.strip()[:120],
            description=(entry.description or "").strip(),
            price=float(entry.price),
            is_available=entry.isAvailable if entry.isAvailable is not None else True,
            is_vegetarian=entry.isVegetarian if entry.isVegetarian is not None else True,
            target_destination=dest,
        )
        db.add(new_item)
        created_items.append(new_item)

    await db.commit()
    invalidate_menu_cache(target_rest_id, restaurant_id)

    for it in created_items:
        await db.refresh(it)

    try:
        await ws_manager.broadcast_event(
            restaurant_id=target_rest_id,
            event_type="menu_item_created",
            payload={"restaurantId": target_rest_id, "count": len(created_items)},
            target_audience=["WAITER", "KITCHEN", "BAR", "HOOKAH", "CUSTOMER", "OWNER"],
        )
    except Exception as ws_err:
        print("[WS_BROADCAST_NOTICE] bulk_create_menu_items:", ws_err)

    return {
        "success": True,
        "count": len(created_items),
        "items": [format_menu_item_response(it) for it in created_items],
    }

