SupplyPrescript – Data Cleaning Results

1. Overview

The data-cleaning script processes the DataCo Smart Supply Chain dataset to prepare it for further analysis and shipment delay prediction.

2. Dataset Summary

Metric| Result
Original rows| 180,519
Original columns| 53
Duplicate rows removed| 0
Completely empty columns removed| 1
Cleaned rows| 180,519
Cleaned columns| 52

3. Cleaning Operations

- Checked whether the source dataset exists.
- Loaded the CSV using pandas.
- Removed duplicate rows.
- Removed columns containing only missing values.
- Reported the remaining missing values.
- Saved the cleaned dataset as "cleaned_supply_chain.csv".

4. Remaining Data Quality Issues

- "Order Zipcode" contains 155,679 missing values.
- "Customer Lname" contains 8 missing values.
- "Customer Zipcode" contains 3 missing values.

The "Product Description" column was completely empty and was removed.

5. Output

The cleaned dataset is saved to "data/cleaned_supply_chain.csv" when the cleaning script runs. GitHub Actions runs the cleaning script and uploads the output as a workflow artifact.

6. Next Steps

- Review remaining missing values with the data engineering team.
- Confirm which columns are relevant to shipment delay prediction.
- Avoid removing useful records without a clear reason.
- Validate the cleaned dataset before model training.
