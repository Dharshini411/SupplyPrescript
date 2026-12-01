import pandas as pd
from pathlib import Path

df = pd.read_csv(
    "data/DataCoSupplyChainDataset.csv",
    encoding="latin1"
)

result = df.groupby("Category Name").agg(
    Total_Sales=("Sales", "sum"),
    Total_Profit=("Order Profit Per Order", "sum")
)

result["Profit_Margin"] = (
    result["Total_Profit"] /
    result["Total_Sales"].replace(0, pd.NA) * 100
).round(2)

Path("reports").mkdir(exist_ok=True)
result.to_csv("reports/profitability_analysis.csv")

print(result)
