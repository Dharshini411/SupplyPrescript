"""
SupplyPrescript - prepare_data.py
Data Engineering: turn the raw DataCo file into a clean table for analysis and modelling.
The raw file is only read; it is never changed.

Steps included so far:
  1. Keep the needed columns and rename them to snake_case
"""

from inspect_data import DEFAULT_INPUT, load_raw

# Raw column -> clean snake_case name (only the columns the shipment table needs)
RENAME = {
    "Order Id": "order_id",
    "Order Item Id": "order_item_id",
    "order date (DateOrders)": "order_date",
    "shipping date (DateOrders)": "ship_date",
    "Customer Id": "customer_id",
    "Customer Segment": "customer_segment",
    "Market": "market",
    "Order Region": "order_region",
    "Order Country": "order_country",
    "Order State": "order_state",
    "Order City": "order_city",
    "Shipping Mode": "shipping_mode",
    "Days for shipment (scheduled)": "scheduled_days",
    "Days for shipping (real)": "real_days",
    "Delivery Status": "delivery_status",
    "Late_delivery_risk": "late_delivery",
    "Order Status": "order_status",
    "Order Item Quantity": "quantity",
    "Sales": "sales",
    "Order Item Discount": "discount",
    "Order Item Total": "item_total",
    "Order Profit Per Order": "profit",
}


def select_columns(raw):
    """Keep only the needed columns and rename them to snake_case."""
    missing = [col for col in RENAME if col not in raw.columns]
    if missing:
        raise ValueError(f"Expected columns not found in the raw file: {missing}")
    return raw[list(RENAME)].rename(columns=RENAME)


def main():
    raw = load_raw(DEFAULT_INPUT)
    items = select_columns(raw)
    print(f"Kept {items.shape[1]} of {raw.shape[1]} columns, {len(items):,} rows")
    print("Columns: " + ", ".join(items.columns))


if __name__ == "__main__":
    main()