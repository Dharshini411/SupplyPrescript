"""
SupplyPrescript - risk_bands.py
Checks candidate Low / Medium / High cut-offs for late_probability on the test set.
It only reads the saved model and the clean data. It does not change anything.
"""

import numpy as np
import pandas as pd

from features import load_model_table, split_data, split_inputs
from predict import load_model

LOW_MEDIUM = 0.60   # late_probability at or above this is Medium or High
MEDIUM_HIGH = 0.90  # late_probability at or above this is High
BORDER = 0.03       # orders this close to a cut-off are "borderline"


def main():
    X, y = split_inputs(load_model_table())
    _, X_test, _, y_test = split_data(X, y)
    p = pd.Series(load_model().predict_proba(X_test)[:, 1], index=X_test.index)

    print(f"Test set: {len(p):,} orders\n")

    print("late_probability per shipping mode (test set):")
    print(f"  {'mode':<16} {'orders':>7} {'min':>7} {'median':>7} {'max':>7}")
    stats = p.groupby(X_test["shipping_mode"]).agg(["count", "min", "median", "max"])
    for mode, row in stats.sort_values("median").iterrows():
        print(f"  {mode:<16} {int(row['count']):>7,} {row['min']:>7.3f} "
              f"{row['median']:>7.3f} {row['max']:>7.3f}")

    levels = pd.Series(np.where(p >= MEDIUM_HIGH, "High",
                                np.where(p >= LOW_MEDIUM, "Medium", "Low")), index=p.index)
    print(f"\nBands: Low < {LOW_MEDIUM}, Medium {LOW_MEDIUM} to < {MEDIUM_HIGH}, High >= {MEDIUM_HIGH}")
    print(f"  {'band':<8} {'orders':>7} {'share':>7} {'really late':>12}")
    for name in ["Low", "Medium", "High"]:
        mask = levels == name
        n = int(mask.sum())
        late = y_test[mask].mean() if n else float("nan")
        print(f"  {name:<8} {n:>7,} {n / len(p):>7.1%} {late:>12.1%}")

    print("\nOrders per band and shipping mode:")
    table = pd.crosstab(X_test["shipping_mode"], levels)
    print(table.reindex(columns=["Low", "Medium", "High"], fill_value=0).to_string())

    print(f"\nBorderline orders (within {BORDER} of a cut-off):")
    for cut in (LOW_MEDIUM, MEDIUM_HIGH):
        print(f"  around {cut}: {int((p - cut).abs().le(BORDER).sum()):,}")


if __name__ == "__main__":
    main()