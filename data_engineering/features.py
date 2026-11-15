"""
SupplyPrescript - features.py
Prepares the inputs (features) and the answer (target) for the delay-risk model.
Reads data/clean/shipments_clean.csv (made by prepare_data.py). It does not change any data.

Steps included so far:
  1. Choose the features that are known when the order is placed
"""

from eda import load_clean, shipped_orders

TARGET = "late_delivery"  # 1 = delivered late, 0 = on time or early

# Known when the order is placed, so they are allowed as model inputs
CATEGORICAL = ["shipping_mode", "market", "order_region", "customer_segment"]
NUMERIC = ["scheduled_days", "n_items", "total_quantity", "total_sales",
           "total_discount", "total_order_value", "total_profit"]

# Columns that are NOT used as inputs, and why
EXCLUDED = {
    "order_id": "just an identifier",
    "customer_id": "just an identifier",
    "order_date": "used in the next step to make month and weekday",
    "ship_date": "only known after the order is shipped (leaks the answer)",
    "real_days": "actual days, only known after delivery (leaks the answer)",
    "delay_days": "made from real_days (leaks the answer)",
    "delivery_status": "the answer written in words (leaks the answer)",
    "order_status": "can change after the order is placed",
    "order_country": "too many different values; market and region already cover the place",
    "order_state": "too many different values; market and region already cover the place",
    "order_city": "too many different values; market and region already cover the place",
    "is_cancelled_or_fraud": "used to drop never-shipped orders, not an input",
}


def check_columns(columns):
    """Every column of the clean table must be a feature, the target or an excluded column."""
    known = set(CATEGORICAL) | set(NUMERIC) | {TARGET} | set(EXCLUDED)
    unknown = sorted(set(columns) - known)
    gone = sorted(known - set(columns))
    if unknown or gone:
        raise ValueError(f"Column lists are out of date. Not classified: {unknown}. Missing: {gone}.")


def load_model_table():
    """Shipped orders only (cancelled and fraud orders never shipped)."""
    orders = load_clean()
    check_columns(orders.columns)
    return shipped_orders(orders)


def split_inputs(table):
    """Inputs (X) and the answer (y) for the model."""
    return table[CATEGORICAL + NUMERIC], table[TARGET]


def main():
    table = load_model_table()
    X, y = split_inputs(table)

    print(f"Shipped orders used: {len(table):,}")
    print(f"Target: {TARGET} (1 = late, 0 = on time or early), {y.mean():.1%} late")

    print(f"\nFeatures ({X.shape[1]}):")
    print(f"  categorical ({len(CATEGORICAL)}): {', '.join(CATEGORICAL)}")
    print(f"  numeric     ({len(NUMERIC)}): {', '.join(NUMERIC)}")

    print(f"\nNot used as features ({len(EXCLUDED)}):")
    for column, reason in EXCLUDED.items():
        print(f"  {column:<22} {reason}")


if __name__ == "__main__":
    main()