import logging
from pathlib import Path

Path("logs").mkdir(exist_ok=True)

logging.basicConfig(
    filename="logs/supplyprescript.log",
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s"
)

def log_info(message):
    logging.info(message)

def log_error(message):
    logging.error(message)

if __name__ == "__main__":
    log_info("SupplyPrescript execution started")
    log_info("Data processing completed")
    print("Project logs generated successfully!")
