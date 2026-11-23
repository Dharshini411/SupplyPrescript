# SupplyPrescript - Data Engineering

**Owner:** Ansh Verma (Team A - Data & Predictive Analytics)

## What this folder does

It prepares the DataCo shipment data and builds a model that gives the late-delivery risk of an order. The backend calls it through `predict.py`.

## Status

- [x] Inspect the dataset (180,519 item rows, 53 columns, no duplicate rows)
- [x] Clean missing and incorrect values, with 13 automatic quality checks
- [x] Organize historical delivery times (65,752 orders, 62,897 shipped, 2,855 cancelled or fraud)
- [x] Provide clean data for the prediction model (train/test split, 16 features)
- [x] Train and compare models, save the chosen model
- [x] Prediction function and input contract for the backend
- [ ] Supplier dataset and shipping costs: not in the DataCo dataset, needs guidance from the team lead

## Folder

| File | What it does |
|---|---|
| `inspect_data.py` | First look at the raw data |
| `prepare_data.py` | Cleans the raw data into `data/clean/shipments_clean.csv` (one row per order) |
| `eda.py`, `make_charts.py` | Exploratory analysis and the charts in `docs/figures/` |
| `features.py` | Chooses the 16 model features, makes the new ones, splits train and test |
| `train_models.py` | Baselines, logistic regression, random forest, gradient boosting |
| `save_model.py` | Trains the chosen model and saves it in `models/` |
| `predict.py` | Late-delivery risk for an order, for the backend |
| `risk_bands.py` | Checks the Low / Medium / High cut-offs on the test set |
| `docs/input_contract.md` | The input and output contract for the backend |
| `docs/model_comparison.csv` | Test scores of all models |

The raw DataCo file goes in `data/raw/` and is not in the repo.

## Run it

The model was built with Python 3.12.5 and scikit-learn 1.9.0, and it also runs on Python 3.13.7 with the same scikit-learn version. Install the pinned versions:

```
pip install -r requirements.txt
```

Then, from this folder:

```
python prepare_data.py
python features.py
python train_models.py
python save_model.py
python predict.py
```

## Results

The test set has 12,580 orders (57.3% late).

| Model | Accuracy | Precision | Recall | F1 |
|---|---|---|---|---|
| Always predict late | 0.573 | 0.573 | 1.000 | 0.729 |
| Shipping mode only (rule) | 0.694 | 0.888 | 0.534 | 0.667 |
| Logistic regression (all) | 0.693 | 0.879 | 0.539 | 0.668 |
| Logistic regression (no shipping mode) | 0.573 | 0.573 | 1.000 | 0.729 |
| Random forest | 0.693 | 0.860 | 0.554 | 0.674 |
| Gradient boosting | 0.695 | 0.878 | 0.542 | 0.670 |

The saved model is logistic regression (AUC 0.742): it has the best AUC, does not overfit and is the simplest to explain.

## Limits

- The only strong signal is the shipping mode. Without it the model is a coin flip (AUC 0.503). So all models stop at about 69% accuracy.
- The model finds about half of the late orders (recall 0.539). Show the result as a risk score, not a certainty.
- In this dataset First Class orders were always late. Do not expect that in real life.

## Using it in the backend

```python
from predict import predict_order, InvalidInputError

result = predict_order(order)   # {"late_probability": 0.3995, "predicted_late": False}
```

An invalid field raises `InvalidInputError` (answer HTTP 422). All fields and values are in `docs/input_contract.md`.

## Risk levels

Cut-offs for `late_probability`, checked on the test set with `risk_bands.py`:

| `check_input_errors.py` | Checks that wrong inputs are rejected and names the bad field |

| Level | late_probability | Test orders | Really late |
|---|---|---|---|
| Low | below 0.60 | 8,243 | 40.8% |
| Medium | 0.60 to below 0.90 | 2,493 | 80.5% |
| High | 0.90 or above | 1,844 | 100% |

The cut-offs sit in the gaps between the probabilities of the shipping modes, so no mode is split. Low does not mean safe. If the model is retrained, check the cut-offs again.