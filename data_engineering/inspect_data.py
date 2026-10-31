"""
SupplyPrescript - inspect_data.py
Data Engineering: inspect the DataCo dataset.
This script only reads the raw file. It does not change or write any data.

Steps included so far:
  1. Load the raw DataCo CSV (ISO-8859-1) and print its size
"""

from pathlib import Path

import pandas as pd

RAW_ENCODING = "ISO-8859-1"  # the raw file is not UTF-8
DEFAULT_INPUT = Path("data/raw/DataCoSupplyChainDataset.csv")


def load_raw(path):
    """Read the raw DataCo CSV (one row per order item)."""
    if not path.exists():
        raise SystemExit(
            f"Raw file not found: {path}\n"
            "Put DataCoSupplyChainDataset.csv inside data/raw/ and run again."
        )
    return pd.read_csv(path, encoding=RAW_ENCODING, low_memory=False)


def main():
    raw = load_raw(DEFAULT_INPUT)
    print(f"Rows: {len(raw):,}   Columns: {raw.shape[1]}")


if __name__ == "__main__":
    main()