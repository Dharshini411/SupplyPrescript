import pandas as pd
from pathlib import Path

DATA_PATH = "data/DataCoSupplyChainDataset.csv"

def analyze_delivery_risk():
    df = pd.read_csv(DATA_PATH, encoding="latin1")

    risk_counts = df["Late_delivery_risk"].value_counts()

    report = risk_counts.reset_index()
    report.columns = ["Delivery_Risk", "Order_Count"]

    Path("reports").mkdir(exist_ok=True)

    report.to_csv(
        "reports/delivery_risk_distribution.csv",
        index=False
    )

    print(report)

if __name__ == "__main__":
    analyze_delivery_risk()
