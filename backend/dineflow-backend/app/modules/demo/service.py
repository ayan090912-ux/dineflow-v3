import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from jose import jwt as jose_jwt
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config.settings import get_settings
from app.modules.business_day.models import BusinessDay
from app.modules.menu.models import MenuCategory, MenuItem
from app.modules.restaurants.models import Restaurant
from app.modules.tables.models import Table, TableSession

DEMO_RESET_INTERVAL_SECONDS = 600  # 10 minutes
DEMO_SANDBOX_TTL_SECONDS = 3600  # 60 minutes before abandoned visitor sandboxes are purged
DEMO_OWNER_UID = "demo-owner-1"
DEMO_OWNER_EMAIL = "demo@dinely.food"

DEMO_PRESET_RESTAURANT_IDS = {
    "RESTAURANT": "demo-restaurant-01",
    "FOOD_CART": "demo-food_cart-01",
}


def normalize_preset(preset: Optional[str]) -> str:
    p = (preset or "RESTAURANT").strip().upper()
    return "FOOD_CART" if p == "FOOD_CART" else "RESTAURANT"


def normalize_session_id(session_id: Optional[str]) -> str:
    """Sanitize a visitor demo session ID into a safe lowercase alphanumeric token."""
    cleaned = re.sub(r"[^a-z0-9]", "", (session_id or "").strip().lower())[:16]
    if len(cleaned) < 4:
        return "01"
    return cleaned


def get_demo_restaurant_id(preset: Optional[str], session_id: Optional[str] = None) -> str:
    norm_preset = normalize_preset(preset)
    norm_session = normalize_session_id(session_id)
    if norm_session == "01":
        return DEMO_PRESET_RESTAURANT_IDS[norm_preset]
    return f"demo-{norm_preset.lower()}-{norm_session}"


def issue_demo_token(restaurant_id: str) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": DEMO_OWNER_UID,
        "uid": DEMO_OWNER_UID,
        "email": DEMO_OWNER_EMAIL,
        "role": "RESTAURANT_OWNER",
        "scope": "OWNER",
        "restaurant_id": restaurant_id,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=15)).timestamp()),
    }
    return jose_jwt.encode(payload, settings.JWT_ACCESS_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def _get_seed_categories(preset: str, rest_id: str) -> List[Dict[str, Any]]:
    if preset == "FOOD_CART":
        return [
            {"id": f"{rest_id}-cat-1", "name": "Kathi Rolls & Wraps", "sort_order": 1},
            {"id": f"{rest_id}-cat-2", "name": "Street Chaat & Snacks", "sort_order": 2},
            {"id": f"{rest_id}-cat-5", "name": "Chai, Lassi & Coolers", "sort_order": 3},
        ]
    return [
        {"id": f"{rest_id}-cat-1", "name": "Indian Starters & Tandoor", "sort_order": 1},
        {"id": f"{rest_id}-cat-2", "name": "Indian Main Course", "sort_order": 2},
        {"id": f"{rest_id}-cat-3", "name": "Biryani, Rice & Breads", "sort_order": 3},
        {"id": f"{rest_id}-cat-4", "name": "Bistro & Bar Bites", "sort_order": 4},
        {"id": f"{rest_id}-cat-6", "name": "Craft Cocktails & Bar", "sort_order": 5},
        {"id": f"{rest_id}-cat-7", "name": "Desserts", "sort_order": 6},
        {"id": f"{rest_id}-cat-8", "name": "Hookah & Shisha Lounge", "sort_order": 7},
    ]


def _get_seed_items(preset: str, rest_id: str) -> List[Dict[str, Any]]:
    if preset == "FOOD_CART":
        return [
            {
                "id": f"{rest_id}-item-1",
                "category_id": f"{rest_id}-cat-1",
                "name": "Double Egg Chicken Kathi Roll",
                "description": "Flaky paratha stuffed with smoky tikka chicken, double egg & mint chutney.",
                "price": 210.0,
                "image_url": "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=300&auto=format&fit=crop&q=80",
                "is_vegetarian": False,
                "dietary_type": "NON_VEG",
                "target_destination": "KITCHEN",
                "is_alcoholic": False,
                "preparation_time_minutes": 8,
            },
            {
                "id": f"{rest_id}-item-2",
                "category_id": f"{rest_id}-cat-1",
                "name": "Paneer Tikka Masala Roll",
                "description": "Charred cottage cheese cubes tossed in spiced makhani gravy inside crispy paratha.",
                "price": 190.0,
                "image_url": "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=300&auto=format&fit=crop&q=80",
                "is_vegetarian": True,
                "dietary_type": "VEG",
                "target_destination": "KITCHEN",
                "is_alcoholic": False,
                "preparation_time_minutes": 7,
            },
            {
                "id": f"{rest_id}-item-3",
                "category_id": f"{rest_id}-cat-2",
                "name": "Mumbai Vada Pav (2 pcs)",
                "description": "Spiced potato fritters in buttered pav with dry garlic chutney & fried green chillies.",
                "price": 110.0,
                "image_url": "https://images.unsplash.com/photo-1606491956689-2ea866880c84?w=300&auto=format&fit=crop&q=80",
                "is_vegetarian": True,
                "dietary_type": "VEG",
                "target_destination": "KITCHEN",
                "is_alcoholic": False,
                "preparation_time_minutes": 5,
            },
            {
                "id": f"{rest_id}-item-4",
                "category_id": f"{rest_id}-cat-5",
                "name": "Masala Cutting Chai",
                "description": "Freshly brewed Assam tea simmered with crushed cardamom, ginger & milk.",
                "price": 75.0,
                "image_url": "https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?w=300&auto=format&fit=crop&q=80",
                "is_vegetarian": True,
                "dietary_type": "VEG",
                "target_destination": "KITCHEN",
                "is_alcoholic": False,
                "preparation_time_minutes": 4,
            },
        ]

    return [
        # Indian Starters & Tandoor
        {
            "id": f"{rest_id}-item-1",
            "category_id": f"{rest_id}-cat-1",
            "name": "Paneer Tikka Angara",
            "description": "Char-grilled cottage cheese cubes marinated in smoked red chilli, yoghurt & ajwain.",
            "price": 340.0,
            "image_url": "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "KITCHEN",
            "is_alcoholic": False,
            "preparation_time_minutes": 14,
        },
        {
            "id": f"{rest_id}-item-2",
            "category_id": f"{rest_id}-cat-1",
            "name": "Murgh Malai Kebab",
            "description": "Melt-in-mouth chicken supreme marinated in cream cheese, cardamom & white pepper.",
            "price": 410.0,
            "image_url": "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": False,
            "dietary_type": "NON_VEG",
            "target_destination": "KITCHEN",
            "is_alcoholic": False,
            "preparation_time_minutes": 16,
        },
        # Indian Main Course
        {
            "id": f"{rest_id}-item-3",
            "category_id": f"{rest_id}-cat-2",
            "name": "Old Delhi Butter Chicken",
            "description": "Tandoor-roasted chicken tikka simmered in velvety tomato, fenugreek & white butter gravy.",
            "price": 490.0,
            "image_url": "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": False,
            "dietary_type": "NON_VEG",
            "target_destination": "KITCHEN",
            "is_alcoholic": False,
            "preparation_time_minutes": 18,
        },
        {
            "id": f"{rest_id}-item-4",
            "category_id": f"{rest_id}-cat-2",
            "name": "Dal Makhani (24-Hr Slow Cooked)",
            "description": "Whole black urad lentils simmered overnight over charcoal with tomato puree & cream.",
            "price": 360.0,
            "image_url": "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "KITCHEN",
            "is_alcoholic": False,
            "preparation_time_minutes": 12,
        },
        # Biryani & Breads
        {
            "id": f"{rest_id}-item-5",
            "category_id": f"{rest_id}-cat-3",
            "name": "Hyderabadi Chicken Dum Biryani",
            "description": "Fragrant aged basmati rice layered with saffron-spiced chicken, caramelized onions & mint.",
            "price": 480.0,
            "image_url": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": False,
            "dietary_type": "NON_VEG",
            "target_destination": "KITCHEN",
            "is_alcoholic": False,
            "preparation_time_minutes": 18,
        },
        {
            "id": f"{rest_id}-item-6",
            "category_id": f"{rest_id}-cat-3",
            "name": "Garlic Butter Naan",
            "description": "Hand-stretched tandoor flatbread brushed with roasted garlic & cultured butter.",
            "price": 95.0,
            "image_url": "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "KITCHEN",
            "is_alcoholic": False,
            "preparation_time_minutes": 6,
        },
        # Bistro & Bar Bites
        {
            "id": f"{rest_id}-item-7",
            "category_id": f"{rest_id}-cat-4",
            "name": "Truffle Parmesan Fries",
            "description": "Hand-cut crispy fries tossed in white truffle oil, aged parmesan & rosemary.",
            "price": 320.0,
            "image_url": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "KITCHEN",
            "is_alcoholic": False,
            "preparation_time_minutes": 8,
        },
        # Craft Cocktails & Bar (Alcoholic only)
        {
            "id": f"{rest_id}-item-8",
            "category_id": f"{rest_id}-cat-6",
            "name": "Mango Chilli Margarita",
            "description": "Silver tequila shaken with Alphonso mango, lime & toasted bird's eye chilli rim.",
            "price": 510.0,
            "image_url": "https://images.unsplash.com/photo-1536935338788-846bb9981813?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "BAR",
            "is_alcoholic": True,
            "preparation_time_minutes": 5,
        },
        {
            "id": f"{rest_id}-item-9",
            "category_id": f"{rest_id}-cat-6",
            "name": "Belgian Witbier Draught (Pint)",
            "description": "Crisp wheat beer on tap with hints of Nagpur orange peel & coriander.",
            "price": 390.0,
            "image_url": "https://images.unsplash.com/photo-1535958636474-b021ee887b13?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "BAR",
            "is_alcoholic": True,
            "preparation_time_minutes": 3,
        },
        {
            "id": f"{rest_id}-item-10",
            "category_id": f"{rest_id}-cat-6",
            "name": "Smoked Old Fashioned",
            "description": "Small-batch bourbon stirred with demerara, aromatic bitters & charred cinnamon smoke.",
            "price": 560.0,
            "image_url": "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "BAR",
            "is_alcoholic": True,
            "preparation_time_minutes": 5,
        },
        # Desserts
        {
            "id": f"{rest_id}-item-11",
            "category_id": f"{rest_id}-cat-7",
            "name": "Warm Gulab Jamun with Rabri",
            "description": "Soft khoya dumplings in saffron-cardamom syrup served over chilled pistachio rabri.",
            "price": 210.0,
            "image_url": "https://images.unsplash.com/photo-1666190092159-3171cf0fbb12?w=300&auto=format&fit=crop&q=80",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "KITCHEN",
            "is_alcoholic": False,
            "preparation_time_minutes": 6,
        },
        # Hookah & Shisha Lounge
        {
            "id": f"{rest_id}-item-12",
            "category_id": f"{rest_id}-cat-8",
            "name": "Double Apple Classic Hookah",
            "description": "Traditional sweet red & green apple blend with aniseed notes and coconut coals.",
            "price": 850.0,
            "image_url": "/images/hookah-demo.webp",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "HOOKAH",
            "is_alcoholic": False,
            "preparation_time_minutes": 10,
        },
        {
            "id": f"{rest_id}-item-13",
            "category_id": f"{rest_id}-cat-8",
            "name": "Brain Freezer Mint & Paan",
            "description": "Icy menthol, Calcutta paan & sweet cardamom cloud session in a chilled base.",
            "price": 950.0,
            "image_url": "/images/hookah-demo.webp",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "HOOKAH",
            "is_alcoholic": False,
            "preparation_time_minutes": 10,
        },
        {
            "id": f"{rest_id}-item-14",
            "category_id": f"{rest_id}-cat-8",
            "name": "Blueberry Mint Fusion",
            "description": "Rich wild blueberry layered with crisp peppermint finish.",
            "price": 900.0,
            "image_url": "/images/hookah-demo.webp",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "HOOKAH",
            "is_alcoholic": False,
            "preparation_time_minutes": 10,
        },
        {
            "id": f"{rest_id}-item-15",
            "category_id": f"{rest_id}-cat-8",
            "name": "Commissioner Grape & Mint",
            "description": "Dark Concord grape paired with fresh garden mint in a ceramic chillum.",
            "price": 980.0,
            "image_url": "/images/hookah-demo.webp",
            "is_vegetarian": True,
            "dietary_type": "VEG",
            "target_destination": "HOOKAH",
            "is_alcoholic": False,
            "preparation_time_minutes": 10,
        },
    ]


async def _delete_demo_restaurant_data(db: AsyncSession, rest_id: str, delete_restaurant: bool = False) -> None:
    """Clear all operational records for a demo restaurant in strict FK order."""
    await db.execute(
        text("DELETE FROM invoice_taxes WHERE bill_id IN (SELECT id FROM bills WHERE restaurant_id = :rid)"),
        {"rid": rest_id},
    )
    await db.execute(text("DELETE FROM payment_transactions WHERE restaurant_id = :rid"), {"rid": rest_id})
    await db.execute(text("DELETE FROM bills WHERE restaurant_id = :rid"), {"rid": rest_id})
    await db.execute(
        text("DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE restaurant_id = :rid)"),
        {"rid": rest_id},
    )
    await db.execute(text("DELETE FROM orders WHERE restaurant_id = :rid"), {"rid": rest_id})
    await db.execute(text("DELETE FROM customer_requests WHERE restaurant_id = :rid"), {"rid": rest_id})
    await db.execute(text("DELETE FROM table_sessions WHERE restaurant_id = :rid"), {"rid": rest_id})
    await db.execute(text("DELETE FROM business_days WHERE restaurant_id = :rid"), {"rid": rest_id})
    if delete_restaurant:
        await db.execute(delete(Table).where(Table.restaurant_id == rest_id))
        await db.execute(delete(MenuItem).where(MenuItem.restaurant_id == rest_id))
        await db.execute(delete(MenuCategory).where(MenuCategory.restaurant_id == rest_id))
        await db.execute(delete(Restaurant).where(Restaurant.id == rest_id))


async def reset_demo_restaurant(
    db: AsyncSession,
    preset: Optional[str] = "RESTAURANT",
    session_id: Optional[str] = None,
) -> Tuple[Restaurant, datetime]:
    """Reset a visitor's isolated demo restaurant back to a clean zero state and re-seed baseline catalog & tables."""
    norm_preset = normalize_preset(preset)
    norm_session = normalize_session_id(session_id)
    rest_id = get_demo_restaurant_id(norm_preset, norm_session)
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()

    res = await db.execute(select(Restaurant).where(Restaurant.id == rest_id))
    rest = res.scalar_one_or_none()

    is_cart = norm_preset == "FOOD_CART"
    base_slug = "demo-cart" if is_cart else "demo"
    session_slug = base_slug if norm_session == "01" else f"{base_slug}-{norm_session}"
    billing_settings = {
        "demoPreset": norm_preset,
        "demoSessionId": norm_session,
        "demoLastResetAt": now_iso,
        "demoResetIntervalSeconds": DEMO_RESET_INTERVAL_SECONDS,
    }
    theme_data = {
        "restaurantName": "THE START Chaat Cart (Demo)" if is_cart else "THE START Bistro (Demo)",
        "tagline": "Hot Street Rolls & Chai · Live Demo" if is_cart else "Multi-Cuisine & Lounge · Live Demo",
        "primaryColor": "#f59e0b",
        "secondaryColor": "#1e293b",
        "accentColor": "#10b981",
        "backgroundColor": "#05070b",
        "textColor": "#f8fafc",
        "fontFamily": "sans",
        "borderRadius": "lg",
        "currency": "INR (₹)",
        "logo": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=240&auto=format&fit=crop&q=80",
        "bannerUrl": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80",
        "barBannerUrl": "https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=1200&auto=format&fit=crop&q=80",
        "hookahBannerUrl": "/images/hookah-demo.webp",
        "banner": "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200&auto=format&fit=crop&q=80",
    }

    if not rest:
        rest = Restaurant(
            id=rest_id,
            name="THE START Chaat Cart (Demo)" if is_cart else "THE START Bistro (Demo)",
            slug=session_slug,
            public_slug=session_slug,
            cuisine="Street Food & Chai" if is_cart else "Multi-Cuisine & Lounge",
            business_type="FOOD_CART" if is_cart else "RESTAURANT",
            has_bar=not is_cart,
            has_hookah=not is_cart,
            has_tables=not is_cart,
            has_kitchen=True,
            has_waiter=not is_cart,
            has_inventory=True,
            has_billing=True,
            enabled_modules=["kitchen", "inventory", "billing"] if is_cart else ["kitchen", "waiter", "bar", "hookah", "tables", "inventory", "billing", "delivery"],
            address="Mumbai",
            phone="+91 75969 61619",
            email=DEMO_OWNER_EMAIL,
            owner_name="Ayan Amity (Demo)",
            owner_email=DEMO_OWNER_EMAIL,
            owner_uid=DEMO_OWNER_UID,
            is_approved=True,
            lifecycle_status="APPROVED",
            status="OPEN",
            currency="INR (₹)",
            tax_percentage=5.0,
            billing_settings_json=billing_settings,
            theme_json=theme_data,
        )
        db.add(rest)
    else:
        rest.deleted_at = None
        rest.is_approved = True
        rest.lifecycle_status = "APPROVED"
        rest.status = "OPEN"
        rest.owner_uid = DEMO_OWNER_UID
        rest.owner_email = DEMO_OWNER_EMAIL
        rest.has_bar = not is_cart
        rest.has_hookah = not is_cart
        rest.has_tables = not is_cart
        rest.has_kitchen = True
        rest.has_waiter = not is_cart
        rest.has_inventory = True
        rest.has_billing = True
        rest.currency = "INR (₹)"
        rest.tax_percentage = 5.0
        rest.billing_settings_json = billing_settings
        rest.theme_json = theme_data

    await db.flush()

    # Clear operational tables in strict FK order
    await _delete_demo_restaurant_data(db, rest_id, delete_restaurant=False)

    # Re-seed clean AVAILABLE tables
    await db.execute(delete(Table).where(Table.restaurant_id == rest_id))
    table_count = 6 if is_cart else 12
    session_qs = f"&session={norm_session}" if norm_session != "01" else ""
    for idx in range(1, table_count + 1):
        num = f"{idx:02d}"
        db.add(
            Table(
                id=f"{rest_id}-tbl-{idx}",
                restaurant_id=rest_id,
                table_number=num,
                section="Main Hall",
                capacity=4 if idx % 2 == 0 else 2,
                status="AVAILABLE",
                is_occupied=False,
                active_session_id=None,
                qr_code_url=f"https://dinely.food/demo?preset={norm_preset}&view=customer{session_qs}&table={num}",
            )
        )

    # Re-seed clean Menu Categories & Items
    await db.execute(delete(MenuItem).where(MenuItem.restaurant_id == rest_id))
    await db.execute(delete(MenuCategory).where(MenuCategory.restaurant_id == rest_id))
    await db.flush()

    for cat in _get_seed_categories(norm_preset, rest_id):
        db.add(
            MenuCategory(
                id=cat["id"],
                restaurant_id=rest_id,
                name=cat["name"],
                sort_order=cat["sort_order"],
                is_enabled=True,
            )
        )
    await db.flush()

    for item in _get_seed_items(norm_preset, rest_id):
        db.add(
            MenuItem(
                id=item["id"],
                restaurant_id=rest_id,
                category_id=item["category_id"],
                name=item["name"],
                description=item["description"],
                price=item["price"],
                image_url=item["image_url"],
                is_available=True,
                is_vegetarian=item["is_vegetarian"],
                dietary_type=item["dietary_type"],
                target_destination=item["target_destination"],
                is_alcoholic=item["is_alcoholic"],
                preparation_time_minutes=item["preparation_time_minutes"],
            )
        )

    # Open a fresh BusinessDay
    db.add(
        BusinessDay(
            id=f"{rest_id}-bday-{uuid.uuid4().hex[:8]}",
            restaurant_id=rest_id,
            business_date=now.strftime("%Y-%m-%d"),
            status="OPEN",
            opened_at=now,
            opened_by="Ayan Amity (Demo)",
        )
    )

    await db.commit()
    await db.refresh(rest)
    return rest, now


async def ensure_demo_fresh(
    db: AsyncSession,
    preset: Optional[str] = "RESTAURANT",
    session_id: Optional[str] = None,
) -> Tuple[Restaurant, datetime, bool]:
    """Ensure the visitor's demo restaurant exists and automatically reset it if >= 10 minutes have elapsed."""
    norm_preset = normalize_preset(preset)
    norm_session = normalize_session_id(session_id)
    rest_id = get_demo_restaurant_id(norm_preset, norm_session)
    res = await db.execute(select(Restaurant).where(Restaurant.id == rest_id))
    rest = res.scalar_one_or_none()
    now = datetime.now(timezone.utc)

    if not rest or rest.is_deleted:
        rest, reset_at = await reset_demo_restaurant(db, norm_preset, norm_session)
        return rest, reset_at, True

    last_reset_raw = (rest.billing_settings_json or {}).get("demoLastResetAt")
    last_reset_dt: Optional[datetime] = None
    if isinstance(last_reset_raw, str):
        try:
            last_reset_dt = datetime.fromisoformat(last_reset_raw.replace("Z", "+00:00"))
        except Exception:
            last_reset_dt = None

    if not last_reset_dt or (now - last_reset_dt).total_seconds() >= DEMO_RESET_INTERVAL_SECONDS:
        rest, reset_at = await reset_demo_restaurant(db, norm_preset, norm_session)
        return rest, reset_at, True

    return rest, last_reset_dt, False


async def cleanup_expired_demo_sandboxes(
    db: AsyncSession,
    ttl_seconds: int = DEMO_SANDBOX_TTL_SECONDS,
) -> int:
    """Garbage-collect abandoned per-visitor demo sandboxes older than ttl_seconds."""
    canonical_ids = set(DEMO_PRESET_RESTAURANT_IDS.values())
    res = await db.execute(select(Restaurant).where(Restaurant.id.like("demo-%")))
    demo_rests = res.scalars().all()
    now = datetime.now(timezone.utc)
    purged = 0

    for rest in demo_rests:
        if rest.id in canonical_ids:
            continue
        last_reset_raw = (rest.billing_settings_json or {}).get("demoLastResetAt")
        ref_dt: Optional[datetime] = None
        if isinstance(last_reset_raw, str):
            try:
                ref_dt = datetime.fromisoformat(last_reset_raw.replace("Z", "+00:00"))
            except Exception:
                ref_dt = None
        if not ref_dt:
            ref_dt = rest.created_at
            if ref_dt and ref_dt.tzinfo is None:
                ref_dt = ref_dt.replace(tzinfo=timezone.utc)
        if not ref_dt or (now - ref_dt).total_seconds() >= ttl_seconds:
            await _delete_demo_restaurant_data(db, rest.id, delete_restaurant=True)
            purged += 1

    if purged > 0:
        await db.commit()
    return purged
