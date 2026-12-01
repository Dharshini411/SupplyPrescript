import pandas as pd
from pathlib import Path

def load_supply_chain_data(file_path):
    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError(
            f"Dataset not found: {file_path}"
        )

    return pd.read_csv(
        path,
        encoding="latin1"
    )


if __name__ == "__main__":
    df = load_supply_chain_data(
        "data/DataCoSupplyChainDataset.csv"
    )

    print("Dataset loaded:", df.shape)
