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

