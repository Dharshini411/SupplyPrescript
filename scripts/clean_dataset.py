from pathlib import Path
import pandas as pd

BASE_DIR = Path(__file__).resolve().parents[1]
INPUT_PATH = BASE_DIR / "data" / "DataCoSupplyChainDataset.csv"
OUTPUT_PATH = BASE_DIR / "data" / "cleaned_supply_chain.csv"


def main():
    if not INPUT_PATH.exists():
        raise FileNotFoundError(f"Dataset not found: {INPUT_PATH}")

    df = pd.read_csv(INPUT_PATH, encoding="latin1", low_memory=False)

    print("SupplyPrescript - Data Cleaning")
    print(f"Original shape: {df.shape}")

    # Remove duplicate rows
    duplicates = df.duplicated().sum()
    df = df.drop_duplicates()
    print(f"Duplicate rows removed: {duplicates}")

    # Drop columns that are completely empty
    empty_columns = df.columns[df.isna().all()].tolist()
    df = df.drop(columns=empty_columns)
    print(f"Completely empty columns removed: {empty_columns}")

    # Preserve records and report remaining missing values
    print(f"Cleaned shape: {df.shape}")
    print("Remaining missing values (top 10):")
    print(
        df.isna().sum()
        .sort_values(ascending=False)
        .head(10)
        .to_string()
    )

    df.to_csv(OUTPUT_PATH, index=False)
    print(f"Cleaned dataset saved to: {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
