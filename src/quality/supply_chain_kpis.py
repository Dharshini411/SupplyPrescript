import pandas as pd
from pathlib import Path

DATA_PATH = "data/DataCoSupplyChainDataset.csv"

def calculate_kpis():
    df = pd.read_csv(DATA_PATH, encoding="latin1")

    total_orders = df["Order Id"].nunique()

    delayed_orders = df.loc[
        df["Late_delivery_risk"] == 1,
        "Order Id"
    ].nunique()

    delay_percentage = (
        delayed_orders / total_orders * 100
        if total_orders else 0
    )

    kpis = {
        "Total Orders": total_orders,
        "Delayed Orders": delayed_orders,
        "Delivery Risk Percentage": round(
            delay_percentage, 2
        )
    }

    Path("reports").mkdir(exist_ok=True)

    pd.DataFrame([kpis]).to_csv(
        "reports/supply_chain_kpis.csv",
        index=False
    )

    print(kpis)

if __name__ == "__main__":
    calculate_kpis()
