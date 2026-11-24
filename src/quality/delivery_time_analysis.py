import pandas as pd
from pathlib import Path

DATA_PATH = "data/DataCoSupplyChainDataset.csv"

def analyze_delivery_time():
    df = pd.read_csv(DATA_PATH, encoding="latin1")

    df["order_date"] = pd.to_datetime(
        df["order date (DateOrders)"],
        errors="coerce"
    )

    df["shipping_date"] = pd.to_datetime(
        df["shipping date (DateOrders)"],
        errors="coerce"
    )

    df["delivery_days"] = (
        df["shipping_date"] - df["order_date"]
    ).dt.days

    report = df["delivery_days"].describe()

    Path("reports").mkdir(exist_ok=True)

    report.to_csv("reports/delivery_time_summary.csv")

    print(report)

if __name__ == "__main__":
    analyze_delivery_time()
