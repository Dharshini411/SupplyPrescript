"""
SupplyPrescript - train_models.py
Trains and checks the delay-risk models, using the training and test sets from features.py.
It only reads data/clean/shipments_clean.csv and does not change any data.

Steps included so far:
  1. Baselines: 'always predict late' and 'shipping mode only'
"""

from sklearn.dummy import DummyClassifier
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score

from features import load_model_table, split_data, split_inputs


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


def show_rule(X_train, y_train):
    """Print the shipping mode rule so it can be read and checked."""
    rates = y_train.groupby(X_train["shipping_mode"]).mean().sort_values(ascending=False)
    print("Shipping mode rule (learned from the training set):")
    for mode, rate in rates.items():
        print(f"  {mode:<16} {rate:>6.1%} late  ->  predict {'late' if rate >= 0.5 else 'not late'}")


def show_results(results):
    """Print one row per model."""
    print(f"{'model':<28} {'accuracy':>9} {'precision':>10} {'recall':>8} {'F1':>7}")
    for name, scores in results.items():
        print(f"{name:<28} {scores['accuracy']:>9.3f} {scores['precision']:>10.3f} "
              f"{scores['recall']:>8.3f} {scores['f1']:>7.3f}")


def main():
    X, y = split_inputs(load_model_table())
    X_train, X_test, y_train, y_test = split_data(X, y)

    print(f"Test set: {len(X_test):,} orders ({y_test.mean():.1%} late). 'Late' is the class to find.\n")
    show_rule(X_train, y_train)

    results = {
        "Always predict late": evaluate(y_test, always_late(X_train, y_train, X_test)),
        "Shipping mode only (rule)": evaluate(y_test, shipping_mode_rule(X_train, y_train, X_test)),
    }
    print()
    show_results(results)
    print("\nprecision: when the model says late, how often it is right")
    print("recall:    of all late orders, how many the model finds")
    print("F1:        one number mixing precision and recall")


if __name__ == "__main__":
    main()