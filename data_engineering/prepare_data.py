"""
SupplyPrescript - prepare_data.py
Data Engineering: turn the raw DataCo file into a clean table for analysis and modelling.
The raw file is only read; it is never changed.

Steps included so far:
  1. Keep the needed columns and rename them to snake_case
  2. Convert order and ship dates from text to real dates
  3. Add delay_days and flag cancelled and fraud orders
  4. Combine order items into one row per order
"""

import pandas as pd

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


DATE_FORMAT = "%m/%d/%Y %H:%M"  # month first, e.g. 1/31/2018 22:56


def parse_dates(items):
    """Convert order and ship dates from text to datetime. Stops on any invalid date."""
    items = items.copy()
    items["order_date"] = pd.to_datetime(items["order_date"], format=DATE_FORMAT, errors="raise")
    items["ship_date"] = pd.to_datetime(items["ship_date"], format=DATE_FORMAT, errors="raise")
    return items


def add_delay_days(items):
    """delay_days = real days - scheduled days (positive = late, negative = early)."""
    items = items.copy()
    items["delay_days"] = items["real_days"] - items["scheduled_days"]
    return items


def flag_cancelled_orders(items):
    """Cancelled and suspected-fraud orders were never shipped; mark them with 1."""
    items = items.copy()
    items["is_cancelled_or_fraud"] = (items["delivery_status"] == "Shipping canceled").astype(int)
    return items


# These columns must be identical for every item inside one order (checked when running)
ORDER_LEVEL = [
    "order_date", "ship_date", "customer_id", "customer_segment", "market",
    "order_region", "order_country", "order_state", "order_city",
    "shipping_mode", "scheduled_days", "real_days", "delay_days", "delivery_status",
    "late_delivery", "order_status", "is_cancelled_or_fraud",
]


def build_orders(items):
    """Combine order items into one row per order (one order = one shipment)."""
    for col in ORDER_LEVEL:
        varying = int((items.groupby("order_id")[col].nunique() > 1).sum())
        if varying:
            raise ValueError(f"{col} changes inside one order ({varying} orders) - cannot combine items")

    agg = {col: (col, "first") for col in ORDER_LEVEL}
    agg.update(
        n_items=("order_item_id", "count"),
        total_quantity=("quantity", "sum"),
        total_sales=("sales", "sum"),
        total_discount=("discount", "sum"),
        total_order_value=("item_total", "sum"),
        total_profit=("profit", "sum"),
    )
    orders = items.groupby("order_id", sort=True).agg(**agg).reset_index()
    for col in ["total_sales", "total_discount", "total_order_value", "total_profit"]:
        orders[col] = orders[col].round(2)
    return orders


def main():
    raw = load_raw(DEFAULT_INPUT)
    items = select_columns(raw)
    kept_columns = items.shape[1]
    items = flag_cancelled_orders(add_delay_days(parse_dates(items)))
    orders = build_orders(items)

    shipped = orders[orders["is_cancelled_or_fraud"] == 0]
    print(f"Kept {kept_columns} of {raw.shape[1]} columns, {len(items):,} item rows")
    print(f"Orders (one row per order): {len(orders):,}")
    print(f"  shipped:          {len(shipped):,}")
    print(f"  cancelled/fraud:  {len(orders) - len(shipped):,}")
    late = int(shipped["late_delivery"].sum())
    print(f"  late (of shipped): {late:,} ({late / len(shipped):.1%})")

    print("\nFirst 3 orders:")
    preview = ["order_id", "order_date", "shipping_mode", "scheduled_days", "real_days",
               "late_delivery", "n_items", "total_sales"]
    print(orders[preview].head(3).to_string(index=False))


if __name__ == "__main__":
    main()