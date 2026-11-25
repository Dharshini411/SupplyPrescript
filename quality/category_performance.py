import pandas as pd
from pathlib import Path

DATA_PATH = "data/DataCoSupplyChainDataset.csv"

def analyze_categories():
    df = pd.read_csv(DATA_PATH, encoding="latin1")

    result = df.groupby("Category Name").agg(
        Total_Orders=("Order Id", "count"),
        Delayed_Orders=("Late_delivery_risk", "sum")
    )

    result["Delay_Risk_Percentage"] = (
        result["Delayed_Orders"] /
        result["Total_Orders"] * 100
    ).round(2)

    result = result.sort_values(
        "Delay_Risk_Percentage",
        ascending=False
    )

    Path("reports").mkdir(exist_ok=True)

    result.to_csv("reports/category_performance.csv")

    print(result.head(10))

if __name__ == "__main__":
    analyze_categories()
