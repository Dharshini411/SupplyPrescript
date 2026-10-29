# Dataset Validation Results

## Objective
Validate the supply chain dataset before using it in SupplyPrescript.

## Validation Checks

| Check | Result |
|---|---|
| Dataset file exists | Passed |
| Required columns present | Passed |
| Total number of rows | 180,519 |
| Total number of columns | 53 |
| Duplicate rows | 0 |
| Missing values | Present; see details below |

## Required Columns
- `Type`
- `Days for shipment (scheduled)`
- `Late_delivery_risk`

All required columns are present.

## Missing Values Summary

| Column | Missing Values |
|---|---:|
| Product Description | 180,519 |
| Order Zipcode | 155,679 |
| Customer Lname | 8 |
| Customer Zipcode | 3 |

The other columns displayed in the top-10 missing-value summary had zero missing values.

## Execution Status
Passed — the validation script executed successfully using GitHub Actions.

## Issues Identified
- Product Description is missing in every row.
- Order Zipcode has a high number of missing values.
- A small number of rows have missing customer last names and zip codes.

## Next Actions
1. Investigate whether the missing fields are needed for shipment-delay prediction.
2. Decide how to handle missing values before model training.
3. Re-run validation after any data-cleaning changes.
