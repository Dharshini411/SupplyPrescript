"""
SupplyPrescript - prepare_data.py
Data Engineering: turn the raw DataCo file into a clean table for analysis and modelling.
The raw file is only read; it is never changed.

Steps included so far:
  1. Keep the needed columns and rename them to snake_case
  2. Convert order and ship dates from text to real dates
  3. Add delay_days and flag cancelled and fraud orders
  4. Combine order items into one row per order
  5. Run data quality checks (the script stops if any check fails)
  6. Write the clean order table to data/clean/shipments_clean.csv
  7. Remove extra spaces from text values (3 region names had them)
"""

from pathlib import Path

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


# Text columns whose values are compared and grouped later, so stray spaces must go
TEXT_COLUMNS = ["customer_segment", "market", "order_region", "order_country", "order_state",
                "order_city", "shipping_mode", "delivery_status", "order_status"]


def tidy_text(values):
    """Remove spaces at the start and end, and turn repeated spaces into one."""
    return values.str.replace(r"\s+", " ", regex=True).str.strip()


def clean_text(items):
    """Remove extra spaces from text values.

    Example: 'US Center ' and 'South of  USA ' in order_region. A model or an API would
    otherwise treat 'US Center' as a different, unknown region.
    Returns the cleaned items and how many different values were changed per column.
    """
    items = items.copy()
    changed = {}
    for column in TEXT_COLUMNS:
        tidy = tidy_text(items[column])
        count = items.loc[items[column] != tidy, column].nunique()
        if count:
            changed[column] = int(count)
        items[column] = tidy
    return items, changed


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


def run_checks(items, orders):
    """Run data quality checks. Stops with an error if any check fails.

    Returns the names of the checks that passed.
    """
    passed = []

    def check(name, condition):
        if not bool(condition):
            raise AssertionError(f"CHECK FAILED: {name}")
        passed.append(name)

    check("no missing values in the kept columns", not items.isna().any().any())
    check("days are never negative", (items[["real_days", "scheduled_days"]] >= 0).all().all())
    check("order_id is unique", orders["order_id"].is_unique)
    check("order count matches the distinct orders in the raw items",
          len(orders) == items["order_id"].nunique())
    check("ship date is never before order date", (orders["ship_date"] >= orders["order_date"]).all())
    check("late_delivery is only 0 or 1", orders["late_delivery"].isin([0, 1]).all())
    check("late_delivery matches delivery_status 'Late delivery'",
          (orders["late_delivery"] == (orders["delivery_status"] == "Late delivery").astype(int)).all())
    shipped = orders[orders["is_cancelled_or_fraud"] == 0]
    check("shipped orders: delay_days > 0 matches late_delivery",
          ((shipped["delay_days"] > 0).astype(int) == shipped["late_delivery"]).all())
    check("cancelled flag matches order_status CANCELED / SUSPECTED_FRAUD",
          (orders["is_cancelled_or_fraud"] ==
           orders["order_status"].isin(["CANCELED", "SUSPECTED_FRAUD"]).astype(int)).all())
    check("total sales matches the items", abs(orders["total_sales"].sum() - items["sales"].sum()) < 1)
    check("total profit matches the items", abs(orders["total_profit"].sum() - items["profit"].sum()) < 1)
    check("item count matches the items", orders["n_items"].sum() == len(items))
    check("no extra spaces in text values",
          all((orders[col] == tidy_text(orders[col])).all() for col in TEXT_COLUMNS))
    return passed


DEFAULT_OUTDIR = Path("data/clean")

# Column order of the clean table
CLEAN_COLUMNS = [
    "order_id", "order_date", "ship_date", "customer_id", "customer_segment",
    "market", "order_region", "order_country", "order_state", "order_city",
    "shipping_mode", "scheduled_days", "real_days", "delay_days",
    "delivery_status", "late_delivery", "order_status",
    "n_items", "total_quantity", "total_sales", "total_discount",
    "total_order_value", "total_profit", "is_cancelled_or_fraud",
]


def write_clean(orders, outdir):
    """Write the clean order table (one row per order, cancelled orders flagged)."""
    outdir.mkdir(parents=True, exist_ok=True)
    clean = orders[CLEAN_COLUMNS]
    path = outdir / "shipments_clean.csv"
    clean.to_csv(path, index=False, lineterminator="\n")  # same file on every computer
    return clean, path


def main():
    raw = load_raw(DEFAULT_INPUT)
    items = select_columns(raw)
    kept_columns = items.shape[1]
    items, fixed = clean_text(items)
    items = flag_cancelled_orders(add_delay_days(parse_dates(items)))
    orders = build_orders(items)
    passed = run_checks(items, orders)
    clean, path = write_clean(orders, DEFAULT_OUTDIR)

    shipped = orders[orders["is_cancelled_or_fraud"] == 0]
    print(f"Kept {kept_columns} of {raw.shape[1]} columns, {len(items):,} item rows")
    print(f"Orders (one row per order): {len(orders):,}")
    print(f"  shipped:          {len(shipped):,}")
    print(f"  cancelled/fraud:  {len(orders) - len(shipped):,}")

    print("\nExtra spaces removed from text values:")
    for column, count in fixed.items():
        print(f"  {column}: {count} different values")
    if not fixed:
        print("  none")

    print(f"\nQuality checks passed: {len(passed)}")
    for name in passed:
        print(f"  [ok] {name}")

    print(f"\nWrote {path.as_posix()}: {len(clean):,} rows, {clean.shape[1]} columns")


if __name__ == "__main__":
    main()