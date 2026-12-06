from decimal import Decimal, ROUND_HALF_UP
from typing import List, Dict, Any
from app.modules.taxes.models import Tax

TWO_PLACES = Decimal("0.01")
FOUR_PLACES = Decimal("0.0001")
HUNDRED = Decimal("100")
ZERO = Decimal("0.00")


def _d(val: Any) -> Decimal:
    """Convert numeric input safely into Decimal."""
    if val is None or val == "":
        return ZERO
    if isinstance(val, Decimal):
        return val
    try:
        return Decimal(str(val))
    except Exception:
        return ZERO


def _q2(val: Decimal) -> Decimal:
    """Quantize Decimal to 2 decimal places using ROUND_HALF_UP."""
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def calculate_taxes(
    items: List[Dict[str, Any]],
    active_taxes: List[Tax],
    tax_categories_map: Dict[str, List[str]],
    tax_items_map: Dict[str, List[str]],
    order_type: str = "DINE_IN",
    discount_amount: float = 0.0,
    discount_percentage: float = 0.0
) -> Dict[str, Any]:
    """
    Authoritative backend tax calculation engine using Decimal-safe monetary arithmetic.

    Priority Resolution Order per item:
    1. Menu Item specific tax (applies_to == "ITEM" and item_id matches)
    2. Category tax (applies_to == "CATEGORY" and category_id matches)
    3. Restaurant default tax (applies_to == "ORDER")

    Supports:
    - Multiple taxes on same order/item
    - Percentage vs Fixed Amount
    - Excluded vs Included taxes (properly combining multi-inclusive rates)
    - Order type filtering (Dine-in, Takeaway, Delivery)
    - Pro-rated discount deduction prior to taxable basis calculation
    """
    normalized_order_type = (order_type or "DINE_IN").upper()

    # Filter taxes applicable to the current order type
    applicable_taxes: List[Tax] = []
    for t in active_taxes:
        if getattr(t, "status", "ACTIVE") != "ACTIVE":
            continue
        valid_types = getattr(t, "applicable_order_types", None) or ["DINE_IN", "TAKEAWAY", "DELIVERY"]
        if isinstance(valid_types, list) and len(valid_types) > 0:
            upper_types = [str(x).upper() for x in valid_types]
            if normalized_order_type not in upper_types:
                continue
        applicable_taxes.append(t)

    # 1. First pass: compute gross item totals and gross subtotal using Decimal
    subtotal = ZERO
    item_rows = []
    for item in items:
        if item.get("status") in ("CANCELLED", "VOID") or item.get("is_cancelled") or item.get("isCancelled"):
            continue
        item_id = str(item.get("menuItemId") or item.get("menu_item_id") or item.get("id") or "")
        cat_id = str(item.get("categoryId") or item.get("category_id") or item.get("category") or "")
        raw_price = item.get("price")
        if raw_price is None:
            raw_price = item.get("unit_price")
        if raw_price is None:
            raw_price = item.get("unitPrice")
        price = _d(raw_price)
        qty = max(0, int(item.get("quantity") or 1))
        if qty == 0:
            continue
        if price == ZERO and item.get("totalPrice") is not None:
            price = _q2(_d(item.get("totalPrice")) / Decimal(qty))
        elif price == ZERO and item.get("total_price") is not None:
            price = _q2(_d(item.get("total_price")) / Decimal(qty))
        item_gross = _q2(price * Decimal(qty))
        subtotal = _q2(subtotal + item_gross)
        item_rows.append({
            "item_id": item_id,
            "cat_id": cat_id,
            "price": price,
            "qty": qty,
            "item_gross": item_gross,
        })

    # 2. Determine effective discount and taxable subtotal
    eff_discount = _q2(_d(discount_amount))
    disc_pct_dec = _d(discount_percentage)
    if disc_pct_dec > ZERO and eff_discount == ZERO:
        eff_discount = _q2(subtotal * (disc_pct_dec / HUNDRED))
    eff_discount = min(eff_discount, subtotal)
    taxable_subtotal = max(ZERO, _q2(subtotal - eff_discount))

    tax_totals: Dict[str, Dict[str, Any]] = {}
    for t in applicable_taxes:
        rate_val = float(_d(t.rate)) if t.type == "PERCENTAGE" else float(_d(getattr(t, "fixed_amount", 0.0)))
        tax_totals[t.id] = {
            "tax_id": t.id,
            "name": t.name,
            "type": t.type,
            "rate": rate_val,
            "amount": ZERO,
            "is_inclusive": bool(t.is_inclusive),
        }

    # 3. Second pass: Calculate taxable base per item (prorated discount) and apply matched taxes
    accumulated_item_taxable = ZERO
    for idx, row in enumerate(item_rows):
        item_id = row["item_id"]
        cat_id = row["cat_id"]
        qty = row["qty"]
        item_gross = row["item_gross"]

        if subtotal > ZERO and eff_discount > ZERO:
            if idx == len(item_rows) - 1:
                item_taxable = max(ZERO, _q2(taxable_subtotal - accumulated_item_taxable))
            else:
                disc_ratio = eff_discount / subtotal
                item_disc = _q2(item_gross * disc_ratio)
                item_taxable = max(ZERO, _q2(item_gross - item_disc))
                accumulated_item_taxable = _q2(accumulated_item_taxable + item_taxable)
        else:
            item_taxable = item_gross

        item_taxes = [
            t for t in applicable_taxes
            if getattr(t, "applies_to", "ORDER") == "ITEM" and item_id in tax_items_map.get(t.id, [])
        ]

        cat_taxes = []
        if not item_taxes and cat_id:
            cat_taxes = [
                t for t in applicable_taxes
                if getattr(t, "applies_to", "ORDER") == "CATEGORY" and cat_id in tax_categories_map.get(t.id, [])
            ]

        order_taxes = [t for t in applicable_taxes if getattr(t, "applies_to", "ORDER") == "ORDER"]
        matched_taxes = item_taxes or cat_taxes or order_taxes

        seen_ids = set()
        unique_matched_taxes = []
        for t in matched_taxes:
            if t.id not in seen_ids:
                seen_ids.add(t.id)
                unique_matched_taxes.append(t)

        incl_pct_taxes = [t for t in unique_matched_taxes if t.is_inclusive and t.type == "PERCENTAGE"]
        incl_fixed_taxes = [t for t in unique_matched_taxes if t.is_inclusive and t.type != "PERCENTAGE"]
        excl_taxes = [t for t in unique_matched_taxes if not t.is_inclusive]

        # Inclusive Fixed Taxes
        fixed_incl_sum = sum((_d(getattr(t, "fixed_amount", 0.0)) * Decimal(qty) for t in incl_fixed_taxes), ZERO)
        item_taxable_after_fixed = max(ZERO, _q2(item_taxable - fixed_incl_sum))
        for t in incl_fixed_taxes:
            t_fixed = _d(getattr(t, "fixed_amount", 0.0))
            t_amt = min(_q2(t_fixed * Decimal(qty)), item_taxable)
            if t.id in tax_totals:
                tax_totals[t.id]["amount"] = _q2(tax_totals[t.id]["amount"] + t_amt)

        # Inclusive Percentage Taxes collectively to preserve compound net base
        if incl_pct_taxes:
            sum_incl_rate = sum((_d(t.rate) for t in incl_pct_taxes), ZERO)
            if sum_incl_rate > ZERO:
                divisor = Decimal("1") + (sum_incl_rate / HUNDRED)
                item_net_base = (item_taxable_after_fixed / divisor).quantize(FOUR_PLACES, rounding=ROUND_HALF_UP)
            else:
                item_net_base = item_taxable_after_fixed
            for t in incl_pct_taxes:
                t_amt = _q2(item_net_base * (_d(t.rate) / HUNDRED))
                if t.id in tax_totals:
                    tax_totals[t.id]["amount"] = _q2(tax_totals[t.id]["amount"] + t_amt)

        # Exclusive Taxes
        for t in excl_taxes:
            if t.type == "PERCENTAGE":
                t_amt = _q2(item_taxable * (_d(t.rate) / HUNDRED))
            else:
                t_fixed = _d(getattr(t, "fixed_amount", 0.0))
                t_amt = _q2(t_fixed * Decimal(qty))
            if t.id in tax_totals:
                tax_totals[t.id]["amount"] = _q2(tax_totals[t.id]["amount"] + t_amt)

    total_excluded_tax = ZERO
    total_included_tax = ZERO
    tax_breakdown = []

    for _t_id, data in tax_totals.items():
        amt_dec = _q2(data["amount"])
        if amt_dec >= ZERO:
            tax_breakdown.append({
                "tax_id": data["tax_id"],
                "name": data["name"],
                "type": data["type"],
                "rate": data["rate"],
                "amount": float(amt_dec),
                "is_inclusive": data["is_inclusive"],
            })
            if data["is_inclusive"]:
                total_included_tax = _q2(total_included_tax + amt_dec)
            else:
                total_excluded_tax = _q2(total_excluded_tax + amt_dec)

    subtotal = _q2(subtotal)
    total_excluded_tax = _q2(total_excluded_tax)
    total_included_tax = _q2(total_included_tax)
    grand_total = _q2(taxable_subtotal + total_excluded_tax)

    return {
        "subtotal": float(subtotal),
        "discount_amount": float(eff_discount),
        "discount_percentage": float(_d(discount_percentage)),
        "taxable_amount": float(taxable_subtotal),
        "total_excluded_tax": float(total_excluded_tax),
        "total_included_tax": float(total_included_tax),
        "total_tax_amount": float(total_excluded_tax),
        "grand_total": float(grand_total),
        "tax_breakdown": tax_breakdown,
    }
