"""
SupplyPrescript - eda.py
Exploratory data analysis on the clean order table.
Reads data/clean/shipments_clean.csv (made by prepare_data.py). It does not change any data.

Steps included so far:
  1. Late vs on-time balance of shipped orders
  2. Late rate by shipping mode
  3. Late rate by market and customer segment, and which column matters most
  4. Late rate by month and weekday of the order
"""

import calendar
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


def show_by_shipping_mode(shipped):
    """Late rate for each shipping mode, next to the promised and the actual days."""
    table = (
        shipped.groupby("shipping_mode")
        .agg(
            orders=("order_id", "count"),
            scheduled_days=("scheduled_days", "mean"),
            real_days=("real_days", "mean"),
            late_rate=("late_delivery", "mean"),
        )
        .sort_values("late_rate", ascending=False)
    )
    print(f"{'shipping mode':<16} {'orders':>7} {'promised':>9} {'actual':>8} {'late':>7}")
    for mode, row in table.iterrows():
        print(f"{mode:<16} {int(row['orders']):>7,} {row['scheduled_days']:>9.1f} "
              f"{row['real_days']:>8.2f} {row['late_rate']:>7.1%}")
    print("(promised and actual are average days)")
    print(f"\nLate rate ranges from {table['late_rate'].min():.1%} to {table['late_rate'].max():.1%} "
          "across shipping modes.")


def late_rates(shipped, column):
    """Number of orders and late rate for every value of one column."""
    return (
        shipped.groupby(column)
        .agg(orders=("order_id", "count"), late_rate=("late_delivery", "mean"))
        .sort_values("late_rate", ascending=False)
    )


def show_by_group(shipped, column, title):
    """Print the late rate for every value of one column."""
    table = late_rates(shipped, column)
    print(f"Late rate by {title}:")
    print(f"  {title:<16} {'orders':>7} {'late':>7}")
    for name, row in table.iterrows():
        print(f"  {name:<16} {int(row['orders']):>7,} {row['late_rate']:>7.1%}")


def show_gaps(shipped, columns):
    """Gap between the highest and the lowest late rate for each column."""
    print("Gap between the highest and the lowest late rate (percentage points):")
    for column in columns:
        rates = late_rates(shipped, column)["late_rate"]
        print(f"  {column:<18} {(rates.max() - rates.min()) * 100:>5.1f}")


WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def add_time_columns(shipped):
    """Add the month (1-12) and the weekday name of the order date."""
    shipped = shipped.copy()
    shipped["month"] = shipped["order_date"].dt.month
    shipped["weekday"] = shipped["order_date"].dt.day_name()
    return shipped


def show_by_time(shipped, column, title, order, labels=None):
    """Print the late rate for every month or weekday, in calendar order."""
    table = late_rates(shipped, column).loc[order]
    print(f"Late rate by {title}:")
    print(f"  {title:<10} {'orders':>7} {'late':>7}")
    for key, row in table.iterrows():
        label = labels[key] if labels else key
        print(f"  {label:<10} {int(row['orders']):>7,} {row['late_rate']:>7.1%}")


def main():
    orders = load_clean()
    shipped = add_time_columns(shipped_orders(orders))
    show_balance(shipped)
    print()
    show_by_shipping_mode(shipped)
    print()
    show_by_group(shipped, "market", "market")
    print()
    show_by_group(shipped, "customer_segment", "segment")
    print()
    show_by_time(shipped, "month", "month", list(range(1, 13)), calendar.month_abbr)
    print()
    show_by_time(shipped, "weekday", "weekday", WEEKDAYS)
    print()
    show_gaps(shipped, ["shipping_mode", "market", "customer_segment", "month", "weekday"])


if __name__ == "__main__":
    main()