# SupplyPrescript – API Testing Report

## 1. Overview

This document summarizes the manual API testing and automated test coverage of the SupplyPrescript backend.

**Testing environment:**
- Framework: FastAPI
- Server: Uvicorn
- Database: SQLite
- ORM: SQLAlchemy
- Testing interface: FastAPI Swagger UI (`/docs`)
- Automated testing: Python unittest

## 2. API Endpoint Testing

| API Endpoint | Test Scenario | Result |
|---|---|---|
| GET `/` | Check API welcome response | Passed |
| GET `/health` | Check API health | Passed |
| GET `/shipments` | Retrieve shipment records | Passed |
| POST `/recommendations` | Generate shipment recovery recommendations | Passed |
| POST `/decisions` | Save managerial decisions | Passed |
| GET `/decisions` | Retrieve saved decisions | Passed |
| POST `/outcomes` | Record actual shipment outcomes | Passed |
| GET `/outcomes` | Retrieve recorded outcomes | Passed |
| GET `/decisions/{decision_id}/evaluation` | Compare estimated and actual performance | Passed |

## 3. Machine Learning Prediction

The recommendations endpoint integrates the trained machine learning model to predict shipment delay probability.

The model output is used to classify shipment risk:

- Low risk: Probability below 0.60
- Medium risk: Probability from 0.60 to below 0.90
- High risk: Probability of 0.90 or above

The resulting risk classification is passed to the rule-based recommendation engine.

## 4. Recovery Recommendation Testing

The recommendation engine generates recovery options based on the predicted risk.

| Risk Level | Recommendations |
|---|---:|
| Low | 0 |
| Medium | 2 |
| High | 3 |

Available recovery options include:
- Delay launch
- Secondary supplier
- Air freight

**Note:** Recommendation costs and delivery-time reductions are illustrative assumptions and require business validation.

## 5. Decision and Outcome Tracking

The following workflows were tested successfully:

- Saving a selected recovery option.
- Recording estimated cost and delivery duration.
- Recording actual shipment cost and delivery duration.
- Retrieving stored decisions and outcomes.

## 6. Decision Evaluation

The endpoint `GET /decisions/{decision_id}/evaluation` compares estimated decision performance with actual shipment results.

Evaluation includes:

- Estimated and actual costs.
- Cost difference and percentage difference.
- Cost status.
- Estimated and actual delivery duration.
- Delivery difference in days.
- Delivery performance status.

Tested delivery statuses include:
- Faster than estimated
- On time
- Slower than estimated

## 7. Input Validation and Error Handling

Validation tests cover:

- Invalid shipment and decision IDs.
- Negative or invalid cost values.
- Invalid delivery durations.
- Invalid risk levels.
- Missing decision or outcome records.
- Invalid API request data.

Expected HTTP error responses, including 404 and 422, were tested.

## 8. Automated Testing Results

The automated test suite covers API endpoints, recommendation logic, and prediction services.

**Latest recorded test result:**
- Total tests: 34
- Passed: 34
- Failed: 0

Command used:

`python -m unittest discover -s tests -v`

## 9. Conclusion

The SupplyPrescript backend supports machine learning-based shipment delay prediction, rule-based recovery recommendations, managerial decision tracking, shipment outcome recording, and performance evaluation.

Manual API testing and automated tests demonstrate the implemented functionality and its validation behavior.

**Future improvements:** Model performance optimization, frontend integration, authentication, production deployment, and automated model retraining.
