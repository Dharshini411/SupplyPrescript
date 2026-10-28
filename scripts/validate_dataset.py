from pathlib import Path
import pandas as pd

DATA_PATH = (
    Path(__file__).resolve().parents[1]
    / "data"
    / "DataCoSupplyChainDataset.csv"
)

REQUIRED_COLUMNS = [
    "Type",
    "Days for shipping (scheduled)",
    "Late_delivery_risk",
]


def main():
    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Dataset not found: {DATA_PATH}"
        )

    df = pd.read_csv(
        DATA_PATH,
        encoding="latin1",
        low_memory=False,
    )

    print("SupplyPrescript - Dataset Validation")
    print(f"Rows: {len(df):,}")
    print(f"Columns: {len(df.columns)}")

    missing_columns = [
        column
        for column in REQUIRED_COLUMNS
        if column not in df.columns
    ]

    if missing_columns:
        print("Missing required columns:", missing_columns)
    else:
        print("All required columns are present.")

    print(f"Duplicate rows: {df.duplicated().sum():,}")

    print("\nTop 10 columns by missing values:")
    print(
        df.isnull()
        .sum()
        .sort_values(ascending=False)
        .head(10)
        .to_string()
    )


if __name__ == "__main__":
    main()
