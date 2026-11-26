import pandas as pd

from data_quality_checks import (
    check_missing_values,
    check_duplicates,
    generate_quality_report
)

def run_checks():
    df = pd.read_csv(
        "data/DataCoSupplyChainDataset.csv",
        encoding="latin1"
    )

    print("Running SupplyPrescript Quality Checks")

    print("\n1. Missing Values")
    print(check_missing_values(df))

    print("\n2. Duplicate Records")
    print(check_duplicates(df))

    print("\n3. Quality Report")
    print(generate_quality_report(df))

    print("\nAll checks completed.")

if __name__ == "__main__":
    run_checks()
