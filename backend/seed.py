import csv
import math
import os
from sqlalchemy.orm import Session

try:
    from .models import Shipment
except ImportError:
    from models import Shipment


DEFAULT_DATASET_PATH = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "data",
    "dataco_shipments.csv",
)


def compute_delay_risk(expected_days: int, actual_days: int) -> str:
    """Match threshold risk classification used by /predict-delay."""
    if actual_days >= expected_days:
        return "High"
    if actual_days >= expected_days * 0.75:
        return "Medium"
    return "Low"


def _parse_float(value, default=None):
    if value is None or value == "":
        return default
    try:
        parsed = float(value)
        if not math.isfinite(parsed):
            return default
        return round(parsed, 2)
    except (TypeError, ValueError):
        return default


def seed_shipments_if_empty(db: Session, csv_path: str = DEFAULT_DATASET_PATH) -> int:
    """
    Populate the SQLite shipments table from the existing DataCo dataset working copy
    if no shipment records exist yet. Returns the number of inserted rows.
    """
    if db.query(Shipment.shipment_id).first() is not None:
        return 0

    if not os.path.exists(csv_path):
        return 0

    inserted = 0
    seen_ids = set()

    with open(csv_path, mode="r", encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            raw_order_id = (row.get("Order Id") or "").strip()
            if not raw_order_id:
                continue

            try:
                shipment_id = int(raw_order_id)
                expected_days = int(row.get("Days for shipment (scheduled)", 0))
                actual_days = int(row.get("Days for shipping (real)", 0))
                late_risk_flag = int(row.get("Late_delivery_risk", 0) or 0)
            except (TypeError, ValueError):
                continue

            if shipment_id in seen_ids or expected_days <= 0 or actual_days < 0:
                continue

            seen_ids.add(shipment_id)

            department = (row.get("Department Name") or "").strip()
            market = (row.get("Market") or "").strip()
            supplier = f"{department} ({market})" if department and market else (department or market or "DataCo Supplier")

            origin_city = (row.get("Customer City") or "").strip()
            origin_country = (row.get("Customer Country") or "").strip()
            origin = ", ".join(part for part in (origin_city, origin_country) if part) or "Origin Unknown"

            dest_city = (row.get("Order City") or "").strip()
            dest_country = (row.get("Order Country") or "").strip()
            destination = ", ".join(part for part in (dest_city, dest_country) if part) or "Destination Unknown"

            shipment = Shipment(
                shipment_id=shipment_id,
                order_id=f"ORD-{shipment_id}",
                product=(row.get("Product Name") or f"Order {shipment_id}").strip(),
                category=(row.get("Category Name") or "General").strip(),
                supplier=supplier,
                origin=origin,
                destination=destination,
                shipping_mode=(row.get("Shipping Mode") or "Standard Class").strip(),
                expected_delivery_days=expected_days,
                days_in_transit=actual_days,
                sales=_parse_float(row.get("Sales")),
                profit=_parse_float(row.get("Order Profit Per Order")),
                delivery_status=(row.get("Delivery Status") or "In Transit").strip(),
                late_delivery_risk=late_risk_flag,
                delay_risk=compute_delay_risk(expected_days, actual_days),
                customer_segment=(row.get("Customer Segment") or "Consumer").strip(),
            )
            db.add(shipment)
            inserted += 1

    if inserted > 0:
        try:
            db.commit()
        except Exception:
            db.rollback()
            raise

    return inserted


def seed_sample_decisions_if_empty(db: Session) -> int:
    """
    Populate realistic baseline decisions and verified outcomes if decisions table is empty.
    Links directly to actual DataCo shipments in the database.
    """
    try:
        from .models import Decision, Outcome
    except ImportError:
        from models import Decision, Outcome

    if db.query(Decision).first() is not None:
        return 0

    shipments = db.query(Shipment).order_by(Shipment.shipment_id).limit(6).all()
    if len(shipments) < 3:
        return 0

    inserted = 0

    # 1. Decision 1 on shipment 0: secondary_supplier with verified savings & on-time
    s0 = shipments[0]
    dec0 = Decision(
        shipment_id=s0.shipment_id,
        selected_option="secondary_supplier",
        estimated_cost=1450.0,
        recorded_at="2026-10-15T10:30:00Z"
    )
    db.add(dec0)
    db.flush()

    out0 = Outcome(
        decision_id=dec0.decision_id,
        actual_cost=1380.0,
        actual_delivery_days=max(1, s0.expected_delivery_days - 1),
        notes="Contingency stock delivered 1 day early; saved $70 vs mitigation budget."
    )
    db.add(out0)
    inserted += 1

    # 2. Decision 2 on shipment 1: air_freight on-time with verified savings
    s1 = shipments[1]
    dec1 = Decision(
        shipment_id=s1.shipment_id,
        selected_option="air_freight",
        estimated_cost=2100.0,
        recorded_at="2026-10-22T14:15:00Z"
    )
    db.add(dec1)
    db.flush()

    out1 = Outcome(
        decision_id=dec1.decision_id,
        actual_cost=1950.0,
        actual_delivery_days=max(1, s1.expected_delivery_days),
        notes="Air cargo corridor cleared on scheduled deadline; saved $150 vs authorized air budget."
    )
    db.add(out1)
    inserted += 1

    # 3. Decision 3 on shipment 2: air_freight with cost overrun but on-time delivery
    s2 = shipments[2]
    dec2 = Decision(
        shipment_id=s2.shipment_id,
        selected_option="air_freight",
        estimated_cost=1800.0,
        recorded_at="2026-11-05T09:00:00Z"
    )
    db.add(dec2)
    db.flush()

    out2 = Outcome(
        decision_id=dec2.decision_id,
        actual_cost=1980.0,
        actual_delivery_days=max(1, s2.expected_delivery_days),
        notes="Holiday freight surcharge added $180 to transit cost; delivery deadline was successfully met."
    )
    db.add(out2)
    inserted += 1

    # 4. Decision 4 on shipment 3: delay_launch (pending evaluation)
    if len(shipments) > 3:
        s3 = shipments[3]
        dec3 = Decision(
            shipment_id=s3.shipment_id,
            selected_option="delay_launch",
            estimated_cost=350.0,
            recorded_at="2026-11-12T16:45:00Z"
        )
        db.add(dec3)
        inserted += 1

    # 5. Decision 5 on shipment 4: secondary_supplier (pending evaluation)
    if len(shipments) > 4:
        s4 = shipments[4]
        dec4 = Decision(
            shipment_id=s4.shipment_id,
            selected_option="secondary_supplier",
            estimated_cost=1250.0,
            recorded_at="2026-11-18T11:20:00Z"
        )
        db.add(dec4)
        inserted += 1

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    return inserted

