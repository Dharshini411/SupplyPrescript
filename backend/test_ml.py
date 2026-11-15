import os

from sklearn.pipeline import Pipeline

from ml_service import (
    get_model_metadata,
    load_delay_model,
    predict_from_features,
    predict_shipment_delay,
)
from train_model import (
    CATEGORICAL_FEATURES,
    METADATA_PATH,
    MODEL_PATH,
    NUMERIC_FEATURES,
)


def test_model_artifacts_saved():
    assert os.path.exists(MODEL_PATH)
    assert os.path.getsize(MODEL_PATH) > 0
    assert os.path.exists(METADATA_PATH)


def test_no_leakage_columns_in_model_features():
    used_features = set(NUMERIC_FEATURES + CATEGORICAL_FEATURES)
    leakage_columns = {
        "Late_delivery_risk",
        "Delivery Status",
        "Days for shipping (real)",
        "shipping date (DateOrders)",
        "Order Status",
    }
    assert used_features.isdisjoint(leakage_columns)

    metadata = get_model_metadata()
    assert metadata is not None
    assert metadata["target_column"] == "Late_delivery_risk"
    assert metadata["best_model"] in metadata["models"]


def test_load_joblib_model():
    model = load_delay_model(force_reload=True)
    assert isinstance(model, Pipeline)


def test_predict_from_features_valid_output():
    res = predict_from_features(
        {
            "expected_delivery_days": 1,
            "shipping_mode": "First Class",
            "sales": 327.75,
            "customer_segment": "Corporate",
            "market": "Pacific Asia",
        }
    )
    assert res["delay_risk"] in {"Low", "Medium", "High"}
    assert 0.0 <= res["delay_probability"] <= 100.0
    assert res["predicted_class"] in {0, 1}
    assert isinstance(res["message"], str) and len(res["message"]) > 0
    assert res["model_name"] == "RandomForestClassifier"


def test_predict_from_features_handles_minimal_defaults():
    res = predict_from_features({"expected_delivery_days": 4})
    assert res["delay_risk"] in {"Low", "Medium", "High"}
    assert 0.0 <= res["delay_probability"] <= 100.0


def test_predict_shipment_delay_integrates_ml():
    res = predict_shipment_delay(
        expected_delivery_days=4,
        days_in_transit=2,
        shipment_context={"shipping_mode": "Standard Class", "sales": 299.95},
    )
    assert res["delay_risk"] in {"Low", "Medium", "High"}
    assert "ml_probability" in res
    assert "delay_probability" in res
    assert 0.0 <= res["ml_probability"] <= 100.0
    assert 0.0 <= res["delay_probability"] <= 100.0
    assert res["model_name"] == "RandomForestClassifier"

