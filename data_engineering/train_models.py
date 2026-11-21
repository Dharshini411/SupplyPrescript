"""
SupplyPrescript - train_models.py
Trains and checks the delay-risk models, using the training and test sets from features.py.
It only reads data/clean/shipments_clean.csv and does not change any data.

Steps included so far:
  1. Baselines: 'always predict late' and 'shipping mode only'
  2. Logistic regression, with all features and without shipping mode
  3. Random forest and gradient boosting
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")  # draw to a file, no window
import matplotlib.pyplot as plt
import pandas as pd

from sklearn.dummy import DummyClassifier
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.pipeline import Pipeline

from features import build_preprocessor, load_model_table, split_data, split_inputs

# scheduled_days is fixed by the shipping mode, so both are left out together
SHIPPING_FEATURES = ("shipping_mode", "scheduled_days")
RANDOM_STATE = 42  # same results on every run


def evaluate(y_true, y_pred):
    """Four scores for the 'late' class (1 = late). Higher is better for all of them."""
    return {
        "accuracy": accuracy_score(y_true, y_pred),    # how often the answer is right
        "precision": precision_score(y_true, y_pred),  # when it says late, how often it is right
        "recall": recall_score(y_true, y_pred),        # of all late orders, how many it finds
        "f1": f1_score(y_true, y_pred),                # one number mixing precision and recall
    }


def always_late(X_train, y_train, X_test):
    """Baseline 1: always give the most common answer of the training set (here: late)."""
    model = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)
    return model.predict(X_test)


def shipping_mode_rule(X_train, y_train, X_test):
    """Baseline 2: for each shipping mode, say 'late' if most training orders of that mode were late."""
    rule = (y_train.groupby(X_train["shipping_mode"]).mean() >= 0.5).astype(int)
    default = int(y_train.mean() >= 0.5)  # for a mode never seen in training
    return X_test["shipping_mode"].map(rule).fillna(default).astype(int)


def make_pipeline(model, leave_out=()):
    """Prepare the inputs (see features.py) and then fit the model.

    The same steps are applied to new orders later.
    """
    return Pipeline([
        ("prepare", build_preprocessor(leave_out)),
        ("model", model),
    ])


def train_logistic(X_train, y_train, leave_out=()):
    """Model 1: logistic regression. It gives every feature a weight and adds them up."""
    return make_pipeline(LogisticRegression(max_iter=1000), leave_out).fit(X_train, y_train)


def train_random_forest(X_train, y_train):
    """Model 2: random forest. Many decision trees vote on the answer.

    min_samples_leaf=20 stops the trees from memorising single orders.
    """
    forest = RandomForestClassifier(
        n_estimators=200, min_samples_leaf=20, n_jobs=-1, random_state=RANDOM_STATE)
    return make_pipeline(forest).fit(X_train, y_train)


def train_gradient_boosting(X_train, y_train):
    """Model 3: gradient boosting. Small trees are added one by one, each fixing the
    mistakes of the ones before it."""
    boosting = HistGradientBoostingClassifier(
        max_iter=200, learning_rate=0.05, max_depth=3, random_state=RANDOM_STATE)
    return make_pipeline(boosting).fit(X_train, y_train)


def show_rule(X_train, y_train):
    """Print the shipping mode rule so it can be read and checked."""
    rates = y_train.groupby(X_train["shipping_mode"]).mean().sort_values(ascending=False)
    print("Shipping mode rule (learned from the training set):")
    for mode, rate in rates.items():
        print(f"  {mode:<16} {rate:>6.1%} late  ->  predict {'late' if rate >= 0.5 else 'not late'}")


def show_results(results):
    """Print one row per model."""
    print(f"{'model':<34} {'accuracy':>9} {'precision':>10} {'recall':>8} {'F1':>7}")
    for name, scores in results.items():
        print(f"{name:<34} {scores['accuracy']:>9.3f} {scores['precision']:>10.3f} "
              f"{scores['recall']:>8.3f} {scores['f1']:>7.3f}")

DOCS_DIR = Path("docs")


def save_comparison(results):
    """Save the comparison as a table (CSV) and a chart (PNG) for the report."""
    table = pd.DataFrame(results).T.round(3)
    table.index.name = "model"
    DOCS_DIR.mkdir(exist_ok=True)
    (DOCS_DIR / "figures").mkdir(exist_ok=True)
    table_path = DOCS_DIR / "model_comparison.csv"
    chart_path = DOCS_DIR / "figures" / "model_comparison.png"
    table.to_csv(table_path, lineterminator="\n")

    ax = table.plot(kind="bar", figsize=(11, 5.5), width=0.8)
    ax.set_ylim(0, 1.05)
    ax.set_ylabel("score (higher is better)")
    ax.set_title("Model comparison on the test set (late = 1)")
    ax.legend(loc="lower right", ncol=4)
    ax.tick_params(axis="x", labelrotation=25)
    plt.tight_layout()
    plt.savefig(chart_path, dpi=150)
    plt.close()
    return table_path, chart_path

def main():
    X, y = split_inputs(load_model_table())
    X_train, X_test, y_train, y_test = split_data(X, y)

    print(f"Test set: {len(X_test):,} orders ({y_test.mean():.1%} late). 'Late' is the class to find.\n")
    show_rule(X_train, y_train)

    logistic = train_logistic(X_train, y_train)
    without_shipping = train_logistic(X_train, y_train, leave_out=SHIPPING_FEATURES)
    forest = train_random_forest(X_train, y_train)
    boosting = train_gradient_boosting(X_train, y_train)

    results = {
        "Always predict late": evaluate(y_test, always_late(X_train, y_train, X_test)),
        "Shipping mode only (rule)": evaluate(y_test, shipping_mode_rule(X_train, y_train, X_test)),
        "Logistic regression (all)": evaluate(y_test, logistic.predict(X_test)),
        "Logistic regression (no ship mode)": evaluate(y_test, without_shipping.predict(X_test)),
        "Random forest": evaluate(y_test, forest.predict(X_test)),
        "Gradient boosting": evaluate(y_test, boosting.predict(X_test)),
    }
    print()
    show_results(results)

    table_path, chart_path = save_comparison(results)
    print(f"\nSaved {table_path.as_posix()} and {chart_path.as_posix()}")

    print("\nprecision: when the model says late, how often it is right")
    print("recall:    of all late orders, how many the model finds")
    print("F1:        one number mixing precision and recall")

    print("\nTraining vs test accuracy (a big gap would mean the model memorised the training set):")
    for name, model in [("Logistic regression (all)", logistic),
                        ("Random forest", forest),
                        ("Gradient boosting", boosting)]:
        print(f"  {name:<28} {accuracy_score(y_train, model.predict(X_train)):.3f} train, "
              f"{accuracy_score(y_test, model.predict(X_test)):.3f} test")

    print("\nHow well the models tell late from not late (AUC: 0.5 = coin flip, 1.0 = perfect):")
    for name, model in [("logistic (all features)", logistic),
                        ("logistic (no shipping mode)", without_shipping),
                        ("random forest", forest),
                        ("gradient boosting", boosting)]:
        print(f"  {name:<28} {roc_auc_score(y_test, model.predict_proba(X_test)[:, 1]):.3f}")


if __name__ == "__main__":
    main()