"""
SupplyPrescript - eda.py
Exploratory data analysis on the clean order table.
Reads data/clean/shipments_clean.csv (made by prepare_data.py). It does not change any data.

Steps included so far:
  1. Late vs on-time balance of shipped orders
"""

from pathlib import Path

import pandas as pd

CLEAN_FILE = Path("data/clean/shipments_clean.csv")


def load_clean(path=CLEAN_FILE):
    """Read the clean order table (one row per order)."""
    if not path.exists():
        raise SystemExit(
            f"Clean file not found: {path}\n"
            "Run  python prepare_data.py  first to create it."
        )
    return pd.read_csv(path, parse_dates=["order_date", "ship_date"])


def shipped_orders(orders):
    """Cancelled and fraud orders never shipped, so they are left out of the analysis."""
    return orders[orders["is_cancelled_or_fraud"] == 0]


def show_balance(shipped):
    """How many shipped orders were late and how many were not."""
    total = len(shipped)
    late = int(shipped["late_delivery"].sum())
    on_time = total - late
    print(f"Shipped orders: {total:,}")
    print(f"  on time or early (late_delivery = 0): {on_time:>7,} ({on_time / total:.1%})")
    print(f"  late             (late_delivery = 1): {late:>7,} ({late / total:.1%})")

    print("\nBy delivery status:")
    for status, count in shipped["delivery_status"].value_counts().items():
        print(f"  {status:<18} {count:>7,} ({count / total:.1%})")

    print(f"\nAlways predicting 'late' would already be right {late / total:.1%} of the time.")


def main():
    orders = load_clean()
    shipped = shipped_orders(orders)
    show_balance(shipped)


if __name__ == "__main__":
    main()