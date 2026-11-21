"""
SupplyPrescript - features.py
Prepares the inputs (features) and the answer (target) for the delay-risk model.
Reads data/clean/shipments_clean.csv (made by prepare_data.py). It does not change any data.

Steps included so far:
  1. Choose the features that are known when the order is placed
  2. Create new features from the order date and the order amounts
  3. Split the orders into training and test sets and prepare the inputs for models
"""

import numpy as np
from sklearn.compose import ColumnTransformer
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import OneHotEncoder, StandardScaler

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
    "order_date": "turned into order_month and order_weekday",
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


# New features made from the columns above (all known when the order is placed)
ENGINEERED = {
    "order_month": "month of the order date (1-12)",
    "order_weekday": "weekday of the order date (Monday = 0 ... Sunday = 6)",
    "discount_rate": "total_discount / total_sales (share of the price that was discounted)",
    "price_per_unit": "total_sales / total_quantity (average price of one unit)",
    "profit_margin": "total_profit / total_order_value (profit per unit of money paid)",
}


def add_engineered_features(table):
    """Add the new features. Nothing is divided by zero (checked: all totals are above 0)."""
    table = table.copy()
    table["order_month"] = table["order_date"].dt.month
    table["order_weekday"] = table["order_date"].dt.weekday
    table["discount_rate"] = table["total_discount"] / table["total_sales"]
    table["price_per_unit"] = table["total_sales"] / table["total_quantity"]
    table["profit_margin"] = table["total_profit"] / table["total_order_value"]
    return table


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
    return add_engineered_features(shipped_orders(orders))


def split_inputs(table):
    """Inputs (X) and the answer (y) for the model."""
    inputs = CATEGORICAL + NUMERIC + list(ENGINEERED)
    forbidden = sorted(set(inputs) & set(EXCLUDED))
    if forbidden:
        raise ValueError(f"These columns must not be model inputs: {forbidden}")
    X = table[inputs]
    if X.isna().any().any() or np.isinf(X.select_dtypes("number")).any().any():
        raise ValueError("Features contain missing or infinite values")
    return X, table[TARGET]


TEST_SIZE = 0.2     # 20% of the orders are kept aside to test the model
RANDOM_STATE = 42   # a fixed number gives the same split every time


def split_data(X, y):
    """Training set (80%) and test set (20%) with the same share of late orders in both."""
    return train_test_split(X, y, test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=y)


def build_preprocessor(leave_out=()):
    """Turns the inputs into numbers a model can use (not fitted yet).

    - categories (shipping mode, market, ...) become one 0/1 column per value
    - numbers are scaled to a similar size
    Fit it on the training set only, then apply it to the test set.
    leave_out: names of features to ignore, used to check how much a feature matters.
    """
    categorical = [col for col in CATEGORICAL if col not in leave_out]
    numeric = [col for col in NUMERIC + list(ENGINEERED) if col not in leave_out]
    return ColumnTransformer([
        ("categories", OneHotEncoder(handle_unknown="ignore", sparse_output=False), categorical),
        ("numbers", StandardScaler(), numeric),
    ])


def main():
    table = load_model_table()
    X, y = split_inputs(table)

    print(f"Shipped orders used: {len(table):,}")
    print(f"Target: {TARGET} (1 = late, 0 = on time or early), {y.mean():.1%} late")

    print(f"\nFeatures ({X.shape[1]}):")
    print(f"  categorical ({len(CATEGORICAL)}): {', '.join(CATEGORICAL)}")
    print(f"  numeric     ({len(NUMERIC)}): {', '.join(NUMERIC)}")
    print(f"  new         ({len(ENGINEERED)}): {', '.join(ENGINEERED)}")

    print("\nNew features (smallest / middle / largest value):")
    for column in ENGINEERED:
        values = X[column]
        print(f"  {column:<15} {values.min():>9.2f} {values.median():>9.2f} {values.max():>9.2f}")

    print(f"\nNot used as features ({len(EXCLUDED)}): " + ", ".join(EXCLUDED))

    X_train, X_test, y_train, y_test = split_data(X, y)
    print(f"\nTraining set: {len(X_train):,} orders ({y_train.mean():.1%} late)")
    print(f"Test set:     {len(X_test):,} orders ({y_test.mean():.1%} late)")

    preprocessor = build_preprocessor().fit(X_train)  # learns only from the training set
    print(f"\nAfter preparing: {preprocessor.transform(X_train).shape[1]} number columns per order "
          f"(from {X.shape[1]} features)")


if __name__ == "__main__":
    main()