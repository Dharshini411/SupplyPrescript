"""
Reusable ML Delay Prediction Service for SupplyPrescript.
Loads the persisted scikit-learn pipeline (joblib) and provides pre-delivery
delay risk probabilities and classifications without data leakage.
"""

import json
import os
from typing import Any, Optional

import joblib
import pandas as pd

try:
    from .train_model import (
        CATEGORICAL_FEATURES,
        METADATA_PATH,
        MODEL_PATH,
        NUMERIC_FEATURES,
    )
except ImportError:
    from train_model import (
        CATEGORICAL_FEATURES,
        METADATA_PATH,
        MODEL_PATH,
        NUMERIC_FEATURES,
    )

# Safe median/mode pre-delivery defaults for optional features omitted by minimal callers
DEFAULT_FEATURE_VALUES: dict[str, Any] = {
    "Days for shipment (scheduled)": 4,
    "Order Item Quantity": 1,
    "Order Item Discount Rate": 0.1,
    "Order Item Product Price": 120.0,
    "Sales": 200.0,
    "Latitude": 32.0,
    "Longitude": -85.0,
    "order_month": 6,
    "order_dayofweek": 2,
    "order_hour": 12,
    "Shipping Mode": "Standard Class",
    "Type": "DEBIT",
    "Customer Segment": "Consumer",
    "Market": "LATAM",
    "Order Region": "Central America",
    "Department Name": "Fan Shop",
}

_cached_model = None
_cached_metadata: Optional[dict] = None


def load_delay_model(force_reload: bool = False):
    """Load the saved joblib delay prediction pipeline, caching it in memory."""
    global _cached_model, _cached_metadata
    if _cached_model is not None and not force_reload:
        return _cached_model

    if not os.path.exists(MODEL_PATH):
        _cached_model = None
        return None

    _cached_model = joblib.load(MODEL_PATH)

    if os.path.exists(METADATA_PATH):
        with open(METADATA_PATH, "r", encoding="utf-8") as f:
            _cached_metadata = json.load(f)

    return _cached_model


def get_model_metadata() -> Optional[dict]:
    """Return saved training/evaluation metadata if available."""
    global _cached_metadata
    if _cached_metadata is None and os.path.exists(METADATA_PATH):
        with open(METADATA_PATH, "r", encoding="utf-8") as f:
            _cached_metadata = json.load(f)
    return _cached_metadata


def _build_feature_dataframe(features: dict[str, Any]) -> pd.DataFrame:
    """Map API/shipment keys onto the exact pre-delivery schema expected by the pipeline."""
    alias_map = {
        "expected_delivery_days": "Days for shipment (scheduled)",
        "scheduled_shipping_days": "Days for shipment (scheduled)",
        "shipping_mode": "Shipping Mode",
        "sales": "Sales",
        "order_value": "Sales",
        "customer_segment": "Customer Segment",
        "market": "Market",
        "order_region": "Order Region",
        "department_name": "Department Name",
        "type": "Type",
        "order_item_quantity": "Order Item Quantity",
        "discount_rate": "Order Item Discount Rate",
        "product_price": "Order Item Product Price",
    }

    row = dict(DEFAULT_FEATURE_VALUES)
    for key, value in (features or {}).items():
        if value is None or value == "":
            continue
        target_col = alias_map.get(key, key)
        if target_col in row:
            row[target_col] = value

    for col in CATEGORICAL_FEATURES:
        row[col] = str(row[col]).strip()

    ordered_cols = NUMERIC_FEATURES + CATEGORICAL_FEATURES
    return pd.DataFrame([{col: row[col] for col in ordered_cols}])


def predict_from_features(features: dict[str, Any]) -> dict[str, Any]:
    """
    Run ML inference on pre-delivery shipment features.
    Raises FileNotFoundError if the model artifact has not been trained yet.
    """
    model = load_delay_model()
    if model is None:
        raise FileNotFoundError(
            f"Delay prediction model artifact not found at {MODEL_PATH}"
        )

    df = _build_feature_dataframe(features)
    if hasattr(model, "predict_proba"):
        prob = float(model.predict_proba(df)[0][1])
    else:
        prob = float(model.predict(df)[0])

    prob = max(0.0, min(1.0, prob))
    if prob >= 0.65:
        risk = "High"
        message = "ML model indicates high late delivery risk"
    elif prob >= 0.40:
        risk = "Medium"
        message = "ML model indicates moderate late delivery risk"
    else:
        risk = "Low"
        message = "ML model indicates low late delivery risk"

    metadata = get_model_metadata() or {}
    return {
        "delay_risk": risk,
        "delay_probability": round(prob * 100, 1),
        "predicted_class": int(prob >= 0.5),
        "message": message,
        "model_name": metadata.get("best_model", "scikit-learn"),
    }


def predict_shipment_delay(
    expected_delivery_days: int,
    days_in_transit: int,
    shipment_context: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """
    Predict shipment delay combining live transit progress with the trained ML model.
    Preserves compatibility with POST /predict-delay ({expected_delivery_days, days_in_transit}).
    """
    if expected_delivery_days <= 0 or days_in_transit < 0:
        raise ValueError("Enter valid delivery days")

    features = dict(shipment_context or {})
    features["expected_delivery_days"] = expected_delivery_days

    ml_result = None
    try:
        if load_delay_model() is not None:
            ml_result = predict_from_features(features)
    except Exception:
        ml_result = None

    # Combine elapsed SLA progress with ML model pre-delivery signal
    if days_in_transit >= expected_delivery_days:
        risk = "High"
        message = "Shipment may be delayed"
    elif days_in_transit >= expected_delivery_days * 0.75:
        risk = "Medium"
        message = "Shipment is approaching its delivery deadline"
    elif ml_result is not None and ml_result["delay_risk"] == "High" and days_in_transit > 0:
        risk = "Medium"
        message = f"Elevated ML delay risk ({ml_result['delay_probability']}%) — monitor transit progress"
    else:
        risk = "Low"
        message = "Shipment is currently within its expected delivery time"

    response = {
        "expected_delivery_days": expected_delivery_days,
        "days_in_transit": days_in_transit,
        "delay_risk": risk,
        "message": message,
    }
    if ml_result is not None:
        response["ml_probability"] = ml_result["delay_probability"]
        response["delay_probability"] = ml_result["delay_probability"]
        response["model_name"] = ml_result["model_name"]

    return response

