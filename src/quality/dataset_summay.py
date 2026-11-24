import pandas as pd
import os

DATA_PATH = "data/DataCoSupplyChainDataset.csv"

def generate_summary():
    df = pd.read_csv(DATA_PATH, encoding="latin1")

    summary = df.describe(include="all").transpose()

    os.makedirs("reports", exist_ok=True)

    summary.to_csv("reports/dataset_summary.csv")

    print("Dataset summary generated successfully!")
    print(summary.head())


if __name__ == "__main__":
    generate_summary()
