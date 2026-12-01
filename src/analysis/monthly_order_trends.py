import pandas as pd
from pathlib import Path

df = pd.read_csv(
    "data/DataCoSupplyChainDataset.csv",
    encoding="latin1"
)

df["Order Date"] = pd.to_datetime(
    df["order date (DateOrders)"],
    errors="coerce"
)

df["Month"] = df["Order Date"].dt.to_period("M")

monthly_orders = df.groupby("Month").agg(
    Total_Orders=("Order Id", "nunique"),
    Total_Sales=("Sales", "sum")
)

Path("reports").mkdir(exist_ok=True)
monthly_orders.to_csv("reports/monthly_order_trends.csv")

print(monthly_orders)
