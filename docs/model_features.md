# SupplyPrescript – Model Features

## 1. Objective
Identify suitable input features for predicting shipment delay risk using the DataCo Smart Supply Chain dataset.

## 2. Target Variable
- `Late_delivery_risk`

This is the proposed target for the shipment delay classification model. Confirm its meaning and label distribution before training.

## 3. Candidate Input Features

| Feature | Purpose |
|---|---|
| `Type` | Shipment or order type |
| `Days for shipment (scheduled)` | Scheduled shipping duration |
| `Shipping Mode` | Shipping method |
| `Market` | Market segment |
| `Order Region` | Order region |
| `Order Country` | Order country |
| `Order Item Quantity` | Quantity ordered |
| `Sales` | Sales value |
| `Order Item Discount` | Discount amount |
| `Order Item Product Price` | Product price |

## 4. Data Preparation
- Check missing values in selected features.
- Encode categorical features before model training.
- Confirm numeric columns use suitable data types.
- Split data into training and testing sets.
- Evaluate class balance in the target variable.

## 5. Data Leakage Precautions
Review features that may reveal information only available after shipment or delivery. Avoid using post-outcome information as model input.

## 6. Status
Candidate features documented. Feature selection, leakage review, and model evaluation are pending.
