import pandas as pd
from pathlib import Path

DATA_PATH = "data/DataCoSupplyChainDataset.csv"

def analyze_regions():
    df = pd.read_csv(DATA_PATH, encoding="latin1")

    result = df.groupby("Order Region").agg(
        Total_Orders=("Order Id", "count"),
        Delayed_Orders=("Late_delivery_risk", "sum")
    )

    result["Risk_Percentage"] = (
        result["Delayed_Orders"] /
        result["Total_Orders"] * 100
    ).round(2)

    Path("reports").mkdir(exist_ok=True)

    result.to_csv("reports/regional_delivery_risk.csv")

    print(result.sort_values(
        "Risk_Percentage",
        ascending=False
    ))

if __name__ == "__main__":
    analyze_regions()
