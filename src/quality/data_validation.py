import pandas as pd

def validate_dataset(df):
    if df.empty:
        raise ValueError("Dataset is empty")

    if df.columns.duplicated().any():
        raise ValueError("Duplicate column names found")

    if df["Order Id"].isnull().any():
        raise ValueError("Order ID contains missing values")

    print("Dataset validation passed.")
    return True
