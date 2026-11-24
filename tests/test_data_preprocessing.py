import pandas as pd
from src.data_preprocessing import preprocess_data


def test_column_names_are_trimmed():
    df = pd.DataFrame({
        " Type ": ["DEBIT"]
    })

    result = preprocess_data(df)

    assert "Type" in result.columns


def test_text_values_are_trimmed():
    df = pd.DataFrame({
        "Type": [" DEBIT ", " PAYMENT "]
    })

    result = preprocess_data(df)

    assert result["Type"].tolist() == ["DEBIT", "PAYMENT"]


def test_date_columns_are_converted():
    df = pd.DataFrame({
        "order date (DateOrders)": ["01/01/2018"]
    })

    result = preprocess_data(df)

    assert pd.api.types.is_datetime64_any_dtype(
        result["order date (DateOrders)"]
    )


def test_original_dataframe_is_not_modified():
    df = pd.DataFrame({
        " Type ": [" DEBIT "]
    })

    original_columns = df.columns.tolist()

    preprocess_data(df)

    assert df.columns.tolist() == original_columns


def test_missing_values_are_preserved():
    df = pd.DataFrame({
        "Type": ["DEBIT", None]
    })

    result = preprocess_data(df)

    assert result["Type"].isna().sum() == 1
