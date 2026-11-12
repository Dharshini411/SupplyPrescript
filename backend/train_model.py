"""
Train and evaluate leak-free scikit-learn classification models for shipment delay prediction
using the DataCo Smart Supply Chain dataset (target: Late_delivery_risk).
"""

import io
import json
import os
import subprocess
from datetime import datetime, timezone

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(BACKEND_DIR)
ML_DIR = os.path.join(BACKEND_DIR, "ml")
MODEL_PATH = os.path.join(ML_DIR, "delay_model.joblib")
METADATA_PATH = os.path.join(ML_DIR, "model_metadata.json")

TARGET_COLUMN = "Late_delivery_risk"

# Post-delivery, target-derived, PII, ID, and empty columns strictly excluded to prevent leakage
EXCLUDED_COLUMNS = [
    "Late_delivery_risk",
    "Delivery Status",
    "Days for shipping (real)",
    "shipping date (DateOrders)",
    "Order Status",
    "Order Id",
    "Order Item Id",
    "Order Customer Id",
    "Customer Id",
    "Customer Email",
    "Customer Fname",
    "Customer Lname",
    "Customer Password",
    "Customer Street",
    "Customer Zipcode",
    "Order Zipcode",
    "Order Item Cardprod Id",
    "Product Card Id",
    "Product Image",
    "Product Description",
    "Product Status",
]

NUMERIC_FEATURES = [
    "Days for shipment (scheduled)",
    "Order Item Quantity",
    "Order Item Discount Rate",
    "Order Item Product Price",
    "Sales",
    "Latitude",
    "Longitude",
    "order_month",
    "order_dayofweek",
    "order_hour",
]

CATEGORICAL_FEATURES = [
    "Shipping Mode",
    "Type",
    "Customer Segment",
    "Market",
    "Order Region",
    "Department Name",
]


def load_raw_dataset() -> pd.DataFrame:
    """Load the full DataCo dataset from disk if checked out, else from git origin/main."""
    disk_path = os.path.join(REPO_ROOT, "data", "DataCoSupplyChainDataset.csv")
    if os.path.exists(disk_path):
        return pd.read_csv(disk_path, encoding="latin-1")

    raw_bytes = subprocess.check_output(
        ["git", "show", "origin/main:data/DataCoSupplyChainDataset.csv"],
        cwd=REPO_ROOT,
    )
    return pd.read_csv(io.BytesIO(raw_bytes), encoding="latin-1")


def prepare_features(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series]:
    """Clean dataset, engineer pre-order time features, and enforce leak-free feature set."""
    cleaned = df.dropna(subset=[TARGET_COLUMN]).copy()
    y = cleaned[TARGET_COLUMN].astype(int)

    order_dt = pd.to_datetime(cleaned["order date (DateOrders)"], errors="coerce")
    cleaned["order_month"] = order_dt.dt.month.fillna(1).astype(int)
    cleaned["order_dayofweek"] = order_dt.dt.dayofweek.fillna(0).astype(int)
    cleaned["order_hour"] = order_dt.dt.hour.fillna(12).astype(int)

    feature_cols = NUMERIC_FEATURES + CATEGORICAL_FEATURES
    X = cleaned[feature_cols].copy()

    for col in CATEGORICAL_FEATURES:
        X[col] = X[col].astype(str).str.strip()

    return X, y


def build_preprocessor(dense_output: bool = False) -> ColumnTransformer:
    numeric_transformer = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]
    )
    categorical_transformer = Pipeline(
        steps=[
            ("imputer", SimpleImputer(strategy="most_frequent")),
            (
                "encoder",
                OneHotEncoder(
                    handle_unknown="ignore",
                    sparse_output=not dense_output,
                ),
            ),
        ]
    )
    return ColumnTransformer(
        transformers=[
            ("num", numeric_transformer, NUMERIC_FEATURES),
            ("cat", categorical_transformer, CATEGORICAL_FEATURES),
        ]
    )


def evaluate_predictions(y_true, y_pred) -> dict:
    cm = confusion_matrix(y_true, y_pred).tolist()
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "confusion_matrix": cm,
    }


def train_and_save() -> dict:
    os.makedirs(ML_DIR, exist_ok=True)
    df = load_raw_dataset()
    X, y = prepare_features(df)

    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=0.2,
        random_state=42,
        stratify=y,
    )

    candidates = {
        "LogisticRegression": Pipeline(
            steps=[
                ("preprocessor", build_preprocessor(dense_output=False)),
                ("classifier", LogisticRegression(max_iter=1000, random_state=42)),
            ]
        ),
        "RandomForestClassifier": Pipeline(
            steps=[
                ("preprocessor", build_preprocessor(dense_output=False)),
                (
                    "classifier",
                    RandomForestClassifier(
                        n_estimators=100,
                        max_depth=16,
                        n_jobs=-1,
                        random_state=42,
                    ),
                ),
            ]
        ),
        "HistGradientBoostingClassifier": Pipeline(
            steps=[
                ("preprocessor", build_preprocessor(dense_output=True)),
                (
                    "classifier",
                    HistGradientBoostingClassifier(
                        max_iter=150,
                        learning_rate=0.08,
                        max_depth=8,
                        random_state=42,
                    ),
                ),
            ]
        ),
    }

    results = {}
    best_name = None
    best_pipeline = None
    best_score = (-1.0, -1.0)

    for name, pipeline in candidates.items():
        pipeline.fit(X_train, y_train)
        preds = pipeline.predict(X_test)
        metrics = evaluate_predictions(y_test, preds)
        results[name] = metrics

        score_tuple = (metrics["f1_score"], metrics["accuracy"])
        if score_tuple > best_score:
            best_score = score_tuple
            best_name = name
            best_pipeline = pipeline

    joblib.dump(best_pipeline, MODEL_PATH, compress=3)

    metadata = {
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_rows": int(len(df)),
        "train_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "target_column": TARGET_COLUMN,
        "numeric_features": NUMERIC_FEATURES,
        "categorical_features": CATEGORICAL_FEATURES,
        "excluded_leakage_and_id_columns": EXCLUDED_COLUMNS,
        "best_model": best_name,
        "models": results,
    }

    with open(METADATA_PATH, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    return metadata


if __name__ == "__main__":
    summary = train_and_save()
    print(json.dumps(summary, indent=2))

