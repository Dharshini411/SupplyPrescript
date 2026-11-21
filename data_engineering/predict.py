"""
SupplyPrescript - predict.py
Gives the late-delivery risk of an order, for the backend.

The backend sends the raw order fields (see the input contract). This file checks them,
makes the same features as in training (features.py) and asks the saved model.
Run it directly to try a sample order and to check it against the real data.
"""

import numbers
from datetime import datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from features import (CATEGORICAL, ENGINEERED, NUMERIC, add_engineered_features,
                      load_model_table, split_inputs)

MODEL_PATH = Path(__file__).parent / "models" / "delay_model.joblib"
THRESHOLD = 0.5  # late_probability at or above this means predicted_late = True
RANDOM_STATE = 42

# The backend does not send scheduled_days; it follows from the shipping mode
SCHEDULED_DAYS = {"Same Day": 0, "First Class": 1, "Second Class": 2, "Standard Class": 4}

RAW_NUMBERS = ["n_items", "total_quantity", "total_sales",
               "total_discount", "total_order_value", "total_profit"]
WHOLE_NUMBERS = ["n_items", "total_quantity"]
# These must be above 0: some of the new features divide by them
ABOVE_ZERO = ["n_items", "total_quantity", "total_sales", "total_order_value"]

SAMPLE_ORDER = {
    "shipping_mode": "Standard Class",
    "market": "LATAM",
    "order_region": "South America",
    "customer_segment": "Consumer",
    "order_date": "2015-01-01T05:15:00",
    "n_items": 2,
    "total_quantity": 7,
    "total_sales": 419.93,
    "total_discount": 68.39,
    "total_order_value": 351.54,
    "total_profit": 65.84,
}


class InvalidInputError(ValueError):
    """A field is missing or has a value the model cannot use. The backend should answer HTTP 422."""

    def __init__(self, field, message):
        super().__init__(f"{field}: {message}")
        self.field = field


_model = None


def load_model():
    """Load the saved model once and keep it."""
    global _model
    if _model is None:
        _model = joblib.load(MODEL_PATH)
    return _model


def allowed_values(model):
    """The values the model knows for each text field (taken from the saved model itself)."""
    encoder = model.named_steps["prepare"].named_transformers_["categories"]
    return {col: [str(v) for v in values] for col, values in zip(CATEGORICAL, encoder.categories_)}


def clean_order(order, allowed):
    """Check one order. Returns its fields with clean types, or raises InvalidInputError."""
    if not isinstance(order, dict):
        raise InvalidInputError("order", "must be an object with the order fields")
    row = {}

    for field in CATEGORICAL:
        value = order.get(field)
        if value is None:
            raise InvalidInputError(field, "missing")
        if value not in allowed[field]:
            raise InvalidInputError(field, f"unknown value {value!r}. Allowed: {', '.join(allowed[field])}")
        row[field] = value

    raw_date = order.get("order_date")
    if raw_date is None:
        raise InvalidInputError("order_date", "missing")
    try:
        row["order_date"] = datetime.fromisoformat(raw_date).replace(tzinfo=None)
    except (TypeError, ValueError):
        raise InvalidInputError(
            "order_date", f"must be an ISO datetime like '2015-01-01T05:15:00', got {raw_date!r}")

    for field in RAW_NUMBERS:
        value = order.get(field)
        if value is None:
            raise InvalidInputError(field, "missing")
        if isinstance(value, bool) or not isinstance(value, numbers.Real):
            raise InvalidInputError(field, f"must be a number, got {value!r}")
        value = float(value)
        if not np.isfinite(value):
            raise InvalidInputError(field, "must be a finite number")
        if field in WHOLE_NUMBERS and not value.is_integer():
            raise InvalidInputError(field, f"must be a whole number, got {value}")
        if field in ABOVE_ZERO and value <= 0:
            raise InvalidInputError(field, f"must be above 0, got {value}")
        row[field] = value

    row["scheduled_days"] = SCHEDULED_DAYS[row["shipping_mode"]]
    return row


def predict_many(orders):
    """Late-delivery risk for a list of orders. One result per order, in the same order."""
    if not orders:
        return []
    model = load_model()
    allowed = allowed_values(model)
    table = pd.DataFrame([clean_order(order, allowed) for order in orders])
    table["order_date"] = pd.to_datetime(table["order_date"])
    table = add_engineered_features(table)  # same code as in training
    X = table[CATEGORICAL + NUMERIC + list(ENGINEERED)]
    probabilities = model.predict_proba(X)[:, 1]  # column 1 = late
    return [{"late_probability": round(float(p), 4), "predicted_late": bool(p >= THRESHOLD)}
            for p in probabilities]


def predict_order(order):
    """Late-delivery risk for one order (a dict with the 11 fields of the input contract)."""
    return predict_many([order])[0]


def check_against_data(n_orders=5000):
    """Send real orders through predict_many and compare with the model on the training-style table."""
    table = load_model_table()
    X, _ = split_inputs(table)

    for mode, days in table.groupby("shipping_mode")["scheduled_days"].unique().items():
        if sorted(days.tolist()) != [SCHEDULED_DAYS[mode]]:
            raise AssertionError(f"scheduled_days for {mode}: data has {sorted(days.tolist())}, "
                                 f"predict.py has {SCHEDULED_DAYS[mode]}")

    sample = table.sample(n_orders, random_state=RANDOM_STATE)
    fields = CATEGORICAL + ["order_date"] + RAW_NUMBERS
    orders = sample[fields].to_dict("records")
    for order in orders:
        order["order_date"] = order["order_date"].isoformat()

    results = predict_many(orders)
    expected = load_model().predict_proba(X.loc[sample.index])[:, 1]
    got = np.array([r["late_probability"] for r in results])
    if not np.allclose(got, expected, atol=1e-4):
        raise AssertionError("CHECK FAILED: probabilities differ from the model on the training-style table")
    if [r["predicted_late"] for r in results] != list(expected >= THRESHOLD):
        raise AssertionError("CHECK FAILED: predicted_late differs from the model")
    return n_orders


def main():
    print("Sample order from the input contract:")
    print(f"  {predict_order(SAMPLE_ORDER)}")

    try:
        predict_order(dict(SAMPLE_ORDER, order_region="Mars"))
    except InvalidInputError as error:
        print(f"\nUnknown region is rejected (the backend answers HTTP 422), field: {error.field}")
        print(f"  {error}")

    count = check_against_data()
    print(f"\nCheck passed: scheduled_days matches the data, and {count:,} real orders give the "
          "same probabilities as in training")


if __name__ == "__main__":
    main()