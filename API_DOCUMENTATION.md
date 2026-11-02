# SupplyPrescript — Backend API Documentation

## Project Overview
SupplyPrescript is a closed-loop prescriptive analytics system for shipment delay prediction, recovery recommendations, manager decisions, and outcome evaluation.

**Backend:** Python, FastAPI  
**Database:** SQLite  
**API Format:** JSON

## API Base URL
Local development:
`http://127.0.0.1:8000`

Swagger documentation:
`http://127.0.0.1:8000/docs`

## Available Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API welcome |
| GET | `/health` | Health check |
| GET | `/shipments` | Retrieve shipments |
| POST | `/predict-delay` | Predict shipment delay |
| POST | `/recommendations` | Generate recovery options |
| POST | `/decisions` | Save manager decision |
| GET | `/decisions` | Retrieve decisions |
| POST | `/outcomes` | Record shipment outcome |
| GET | `/outcomes` | Retrieve outcomes |
| GET | `/decisions/{decision_id}/evaluation` | Evaluate decision |

## 1. Delay Prediction

**POST** `/predict-delay`

Request:
```json
{
  "expected_delivery_days": 14,
  "days_in_transit": 11
}
```

Returns:
- Expected delivery days
- Days in transit
- Delay risk
- Prediction message

## 2. Recovery Recommendations

**POST** `/recommendations`

Request:
```json
{
  "expected_delivery_days": 14,
  "days_in_transit": 15,
  "normal_shipping_cost": 5000
}
```

Returns:
- Delay prediction
- Delay risk
- Recommended recovery options
- Estimated costs
- Estimated delay reduction

## 3. Manager Decision

**POST** `/decisions`

Request:
```json
{
  "shipment_id": 101,
  "selected_option": "air_freight",
  "estimated_cost": 12500
}
```

Saves the selected option and estimated cost.

## 4. Record Actual Outcome

**POST** `/outcomes`

Request:
```json
{
  "decision_id": 3,
  "actual_cost": 13000,
  "actual_delivery_days": 10,
  "notes": "Shipment delivered using air freight"
}
```

Records the actual cost and delivery duration.

## 5. Decision Evaluation

**GET** `/decisions/{decision_id}/evaluation`

Compares estimated cost with actual cost and returns:
- Cost difference
- Percentage difference
- Cost status
- Actual delivery days

## Project Workflow

Predict → Recommend → Decide → Record → Evaluate → Improve

## Current Implementation Status

- FastAPI backend: Implemented
- SQLite persistence: Implemented
- Delay prediction: Temporary rule-based implementation
- Optimization recommendations: Temporary rule-based implementation
- Decision recording: Implemented
- Outcome recording: Implemented
- Cost evaluation: Implemented
- Actual ML model integration: Pending
- Actual optimization engine integration: Pending
- Automated feedback/improvement loop: Pending

**Note:** Current recommendation costs and delay reductions are illustrative rule-based values, not validated operational estimates.
