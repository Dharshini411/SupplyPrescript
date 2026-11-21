"""
SupplyPrescript - save_model.py
Trains the chosen model (logistic regression, all features) on the training set,
checks it on the test set, and saves it for the backend.
The saved file holds the whole pipeline: preparing the inputs and the model together.
"""

import json
import platform
from pathlib import Path

import joblib
import numpy as np
import sklearn

from features import load_model_table, split_data, split_inputs
from train_models import evaluate, train_logistic

MODEL_DIR = Path("models")
MODEL_PATH = MODEL_DIR / "delay_model.joblib"
INFO_PATH = MODEL_DIR / "model_info.json"


def main():
    X, y = split_inputs(load_model_table())
    X_train, X_test, y_train, y_test = split_data(X, y)

    model = train_logistic(X_train, y_train)
    scores = {name: round(float(value), 3)
              for name, value in evaluate(y_test, model.predict(X_test)).items()}

    MODEL_DIR.mkdir(exist_ok=True)
    joblib.dump(model, MODEL_PATH)

    # Load the saved file again: it must give exactly the same probabilities
    loaded = joblib.load(MODEL_PATH)
    if not np.array_equal(model.predict_proba(X_test), loaded.predict_proba(X_test)):
        raise AssertionError("CHECK FAILED: the saved model gives different results")

    info = {
        "model": "Logistic regression (all features)",
        "python_version": platform.python_version(),
        "scikit_learn_version": sklearn.__version__,
        "training_orders": len(X_train),
        "test_orders": len(X_test),
        "test_scores": scores,
        "input_columns": list(X_train.columns),
    }
    INFO_PATH.write_text(json.dumps(info, indent=2) + "\n")

    print(f"Model: {info['model']}")
    print(f"Python {info['python_version']}, scikit-learn {info['scikit_learn_version']}")
    print(f"Trained on {len(X_train):,} orders, tested on {len(X_test):,} orders")
    print(f"Test scores: {scores}")
    print(f"Saved {MODEL_PATH.as_posix()} and {INFO_PATH.as_posix()}")
    print("Check passed: the saved model gives the same probabilities after loading")


if __name__ == "__main__":
    main()