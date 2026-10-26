SupplyPrescript – Data Dictionary

1. Dataset Information

- Dataset: DataCo Smart Supply Chain for Big Data Analysis
- Source: Kaggle
- File: "DataCoSupplyChainDataset.csv"
- Purpose: To support shipment delay prediction and closed-loop prescriptive analytics.

2. Important Columns

Column name| Description| Potential use
"Type"| Type of transaction| Possible input feature
"Days for shipping (scheduled)"| Scheduled shipping duration| Possible input feature
"Late_delivery_risk"| Indicator associated with late delivery risk| Candidate target; verify its definition
"Delivery Status"| Delivery status category| Analysis; check for outcome leakage
"Days for shipping (real)"| Actual shipping duration| Evaluation and analysis; not a prediction input
"Benefit per order"| Benefit associated with an order| Possible business analysis feature
"Sales per customer"| Sales value associated with a customer/order| Possible business analysis feature

3. Feature Selection Notes

- Confirm each column's meaning and data type before modeling.
- Select only information that would be available when a shipment prediction is made.
- Do not use actual shipping duration or post-delivery status as prediction inputs.
- Verify whether "Late_delivery_risk" is suitable as the target variable before training.

4. Data Quality Checks

- Check missing values.
- Check duplicate records.
- Review inconsistent categories and data types.
- Examine class balance for the selected target.
- Record any data cleaning decisions.

5. Status

This is an initial reference for dataset exploration. Column definitions and feature choices must be verified against the dataset and project requirements before model development.
