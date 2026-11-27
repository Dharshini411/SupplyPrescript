import pandas as pd
from pathlib import Path

df = pd.read_csv(
    "data/DataCoSupplyChainDataset.csv",
    encoding="latin1"
)

demand = df.groupby("Product Name").agg(
    Total_Quantity=("Order Item Quantity", "sum"),
    Total_Orders=("Order Id", "nunique")
)

demand = demand.sort_values(
    "Total_Quantity",
    ascending=False
)

Path("reports").mkdir(exist_ok=True)
demand.to_csv("reports/inventory_demand_analysis.csv")

print(demand.head(10))
