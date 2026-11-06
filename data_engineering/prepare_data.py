"""
SupplyPrescript - prepare_data.py
Data Engineering: turn the raw DataCo file into a clean table for analysis and modelling.
The raw file is only read; it is never changed.

Steps included so far:
  1. Keep the needed columns and rename them to snake_case
  2. Convert order and ship dates from text to real dates
  3. Add delay_days and flag cancelled and fraud orders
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


def main():
    raw = load_raw(DEFAULT_INPUT)
    items = select_columns(raw)
    kept_columns = items.shape[1]
    items = parse_dates(items)
    items = add_delay_days(items)
    items = flag_cancelled_orders(items)
    print(f"Kept {kept_columns} of {raw.shape[1]} columns, {len(items):,} rows")
    print(f"Order dates: {items['order_date'].min():%Y-%m-%d} to {items['order_date'].max():%Y-%m-%d}")
    print(f"Ship dates:  {items['ship_date'].min():%Y-%m-%d} to {items['ship_date'].max():%Y-%m-%d}")

    cancelled = items[items["is_cancelled_or_fraud"] == 1]
    print(f"\nCancelled/fraud items: {len(cancelled):,} ({len(cancelled) / len(items):.1%})")
    print(f"  of these, still showing delay_days > 0: {int((cancelled['delay_days'] > 0).sum()):,}"
          "  (they never shipped)")

    shipped = items[items["is_cancelled_or_fraud"] == 0]
    print("\ndelay_days of shipped items (negative = early, positive = late):")
    for days, count in shipped["delay_days"].value_counts().sort_index().items():
        print(f"  {days:>3}: {count:>7,}")


if __name__ == "__main__":
    main()