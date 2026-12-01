import pandas as pd
from pathlib import Path

df = pd.read_csv(
    "data/DataCoSupplyChainDataset.csv",
    encoding="latin1"
)

result = df.groupby("Shipping Mode").agg(
    Total_Orders=("Order Id", "count"),
    Delayed_Orders=("Late_delivery_risk", "sum")
)

result["Risk_Percentage"] = (
    result["Delayed_Orders"] /
    result["Total_Orders"] * 100
).round(2)

Path("reports").mkdir(exist_ok=True)
result.to_csv("reports/shipping_mode_analysis.csv")

print(result)
