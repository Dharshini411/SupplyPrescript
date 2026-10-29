# SupplyPrescript – Testing Checklist

## 1. Dataset Validation
- [x] Confirm the dataset file exists.
- [x] Verify required columns are present.
- [x] Check row and column counts.
- [x] Check duplicate rows.
- [x] Review missing values.

## 2. Data Cleaning
- [x] Remove duplicate rows.
- [x] Remove completely empty columns.
- [x] Save the cleaned dataset.
- [x] Upload the cleaned dataset as a GitHub Actions artifact.
- [ ] Review remaining missing values.
- [ ] Verify the cleaned dataset output.

## 3. Delay Prediction Model
- [ ] Confirm input features and target variable.
- [ ] Split data into training and testing sets.
- [ ] Train a baseline classification model.
- [ ] Evaluate precision, recall, F1-score, and accuracy.
- [ ] Check for data leakage.

## 4. Optimization Engine
- [ ] Define shipment cost and delivery-time constraints.
- [ ] Generate alternative shipment actions.
- [ ] Verify recommendations respect constraints.

## 5. Backend API
- [ ] Test valid requests.
- [ ] Test invalid inputs and error handling.
- [ ] Verify prediction and optimization integration.

## 6. Dashboard
- [ ] Verify prediction results are displayed.
- [ ] Verify recommended actions are displayed.
- [ ] Test dashboard integration with the backend.

## 7. End-to-End Testing
- [ ] Test the complete workflow.
- [ ] Record and resolve integration issues.
- [ ] Document final test results.

## Status
Dataset validation and the initial cleaning workflow have run successfully in GitHub Actions. Remaining checks are pending.
