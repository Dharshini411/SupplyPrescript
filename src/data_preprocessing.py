import pandas as pd


def preprocess_data(df):
    """
    Prepare supply chain data for further analysis
    and machine learning.
    """

    data = df.copy()

    # Remove extra spaces from column names
    data.columns = data.columns.str.strip()

    # Remove leading and trailing spaces from text values
    text_columns = data.select_dtypes(include=["object"]).columns

    for column in text_columns:
        data[column] = data[column].apply(
            lambda value: value.strip() if isinstance(value, str) else value
        )

    # Convert date columns when available
    date_columns = [
        "order date (DateOrders)",
        "shipping date (DateOrders)"
    ]

    for column in date_columns:
        if column in data.columns:
            data[column] = pd.to_datetime(
                data[column], errors="coerce"
            )

    return data


if __name__ == "__main__":
    print("SupplyPrescript - Data Preprocessing Module")
    print("Preprocessing functions are ready to use.")
