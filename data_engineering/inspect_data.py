"""
SupplyPrescript - inspect_data.py
Data Engineering: inspect the DataCo dataset.
This script only reads the raw file. It does not change or write any data.

Steps included so far:
  1. Load the raw DataCo CSV (ISO-8859-1) and print its size
  2. Show every column with its data type and an example value
  3. Count missing values per column
"""

from pathlib import Path

import pandas as pd

RAW_ENCODING = "ISO-8859-1"  # the raw file is not UTF-8
DEFAULT_INPUT = Path("data/raw/DataCoSupplyChainDataset.csv")

# pandas type -> plain name (pandas 2 calls text "object", pandas 3 calls it "str")
TYPE_NAMES = {"int64": "integer", "float64": "decimal"}


def load_raw(path):
    """Read the raw DataCo CSV (one row per order item)."""
    if not path.exists():
        raise SystemExit(
            f"Raw file not found: {path}\n"
            "Put DataCoSupplyChainDataset.csv inside data/raw/ and run again."
        )
    return pd.read_csv(path, encoding=RAW_ENCODING, low_memory=False)


def type_name(series):
    return TYPE_NAMES.get(str(series.dtype), "text")


def show_columns(raw):
    """Print every column with its data type and the first non-empty value."""
    print(f"{'#':>3}  {'column':<32} {'type':<8} example")
    for i, col in enumerate(raw.columns, 1):
        values = raw[col].dropna()
        example = str(values.iloc[0])[:30] if len(values) else "(all empty)"
        print(f"{i:>3}  {col:<32} {type_name(raw[col]):<8} {example}")
    counts = pd.Series([type_name(raw[c]) for c in raw.columns]).value_counts()
    print("\nColumns per type: " + ", ".join(f"{t} {n}" for t, n in counts.items()))


def show_missing(raw):
    """Print every column that has missing (empty) values, with count and share."""
    missing = raw.isna().sum()
    missing = missing[missing > 0].sort_values(ascending=False)
    print(f"{'column':<32} {'missing':>9} {'share':>8}")
    for col, n in missing.items():
        share = n / len(raw)
        share_text = "<0.1%" if share < 0.001 else f"{share:.1%}"
        print(f"{col:<32} {n:>9,} {share_text:>8}")
    print(f"\nColumns with missing values: {len(missing)} of {raw.shape[1]}")


def main():
    raw = load_raw(DEFAULT_INPUT)
    print(f"Rows: {len(raw):,}   Columns: {raw.shape[1]}")
    print()
    show_columns(raw)
    print()
    show_missing(raw)


if __name__ == "__main__":
    main()