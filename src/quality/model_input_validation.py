import pandas as pd

REQUIRED_FEATURES = [
    "Order Item Quantity",
    "Sales",
    "Order Item Discount",
    "Order Item Product Price",
    "Days for shipping (real)",
    "Days for shipment (scheduled)"
]

def validate_model_inputs(df):
    missing_features = [
        feature for feature in REQUIRED_FEATURES
        if feature not in df.columns
    ]

    if missing_features:
        raise ValueError(
            f"Missing model features: {missing_features}"
        )

    print("All required model features are available.")
    return True


if __name__ == "__main__":
    df = pd.read_csv(
        "data/DataCoSupplyChainDataset.csv",
        encoding="latin1"
    )

    validate_model_inputs(df)
