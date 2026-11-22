# Input contract for the backend

The backend sends one order to `predict.py` and gets a late-delivery risk back.

## How to call it

```python
from predict import predict_order, InvalidInputError

try:
    result = predict_order(order)      # order = dict with the 11 fields below
except InvalidInputError as error:
    # answer HTTP 422; error.field is the name of the bad field
    ...
```

`predict_many(list_of_orders)` does the same for a list and returns one result per order, in the same order.

Run the backend from the `data_engineering` folder (or add it to the Python path). Install `requirements.txt` first.

## Input: one order, 11 fields

| Field | Type | Allowed values |
|---|---|---|
| `shipping_mode` | text | `First Class`, `Second Class`, `Same Day`, `Standard Class` |
| `market` | text | `Africa`, `Europe`, `LATAM`, `Pacific Asia`, `USCA` |
| `customer_segment` | text | `Consumer`, `Corporate`, `Home Office` |
| `order_region` | text | one of 23 values, listed below |
| `order_date` | text | ISO datetime, e.g. `2015-01-01T05:15:00` |
| `n_items` | whole number | 1 to 5 in the training data, must be above 0 |
| `total_quantity` | whole number | 1 to 24 in the training data, must be above 0 |
| `total_sales` | decimal | 9.99 to 3449.91 in the training data, must be above 0 |
| `total_discount` | decimal | 0 to 681.50 in the training data |
| `total_order_value` | decimal | 7.49 to 2768.41 in the training data, must be above 0 |
| `total_profit` | decimal | -4325.85 to 980.28 in the training data (can be negative) |

`order_region` values: Canada, Caribbean, Central Africa, Central America, Central Asia, East Africa, East of USA, Eastern Asia, Eastern Europe, North Africa, Northern Europe, Oceania, South America, South Asia, South of USA, Southeast Asia, Southern Africa, Southern Europe, US Center, West Africa, West Asia, West of USA, Western Europe.

The text values must match exactly (capital letters, no extra spaces).

The ranges are the ranges of the training data. They are not enforced: a value outside a range is accepted, but the model has not seen such orders, so treat that result with care. What is enforced: the text values above, a valid date, numbers (not text), whole numbers for `n_items` and `total_quantity`, and "above 0" for the four fields marked above.

You do not send `scheduled_days`, `order_month`, `order_weekday`, `discount_rate`, `price_per_unit` or `profit_margin`. `predict.py` creates them from the fields above, with the same code as in training.

## Output

```json
{ "late_probability": 0.3995, "predicted_late": false }
```

- `late_probability`: number from 0 to 1, rounded to 4 decimals
- `predicted_late`: `true` when `late_probability` is 0.5 or higher

## Errors

A missing field, an unknown text value (for example a region that is not in the list), a bad date or a wrong type raises `InvalidInputError`. The message names the field, for example:

```
order_region: unknown value 'Mars'. Allowed: Canada, Caribbean, ...
```

The backend should answer HTTP 422 and can show the message. The model never guesses a value.

## How to read the result

- The model is logistic regression. On the test set (12,580 orders) it has accuracy 0.693, precision 0.879, recall 0.539 and F1 0.668 (see `docs/model_comparison.csv`).
- It is driven almost entirely by `shipping_mode`. Without it the model is no better than a coin flip (AUC 0.503). In the training set the late rate per mode was: First Class 100%, Second Class 79.9%, Same Day 48.5%, Standard Class 39.8%.
- So show the result as a risk score, not a certainty. It finds about half of the late orders (recall 0.539), and when it says late it is right about 88% of the time.

## Versions

The model file was saved with Python 3.12.5 and scikit-learn 1.9.0 (also written in `models/model_info.json`). Load it with the same scikit-learn version.

## Sample

Input:

```json
{
  "shipping_mode": "Standard Class",
  "market": "LATAM",
  "order_region": "South America",
  "customer_segment": "Consumer",
  "order_date": "2015-01-01T05:15:00",
  "n_items": 2,
  "total_quantity": 7,
  "total_sales": 419.93,
  "total_discount": 68.39,
  "total_order_value": 351.54,
  "total_profit": 65.84
}
```

Output: `{"late_probability": 0.3995, "predicted_late": false}`