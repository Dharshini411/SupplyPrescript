import pandas as pd
from pathlib import Path

df = pd.read_csv(
    "data/DataCoSupplyChainDataset.csv",
    encoding="latin1"
)

result = df.groupby("Customer Segment").agg(
    Total_Orders=("Order Id", "nunique"),
    Total_Sales=("Sales", "sum"),
    Average_Order_Value=("Sales", "mean")
)

Path("reports").mkdir(exist_ok=True)
result.to_csv("reports/customer_segment_analysis.csv")

print(result)
