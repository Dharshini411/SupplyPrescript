# SupplyPrescript – API Testing Report

## 1. Overview

This document records the manual API testing performed for the SupplyPrescript backend using FastAPI Swagger UI.

**Testing environment:**
- Framework: FastAPI
- Server: Uvicorn
- Database: SQLite
- Testing interface: Swagger UI (`/docs`)
- Test type: Manual API testing

## 2. Test Results

| API Endpoint | Test Scenario | Result |
|---|---|---|
| GET `/health` | Check API and database connection | Passed |
| POST `/recommendations` | Medium delay risk | Passed |
| POST `/recommendations` | High delay risk | Passed |
| POST `/decisions` | Save manager decision | Passed |
| POST `/outcomes` | Record actual shipment outcome | Passed |

## 3. Recommendation Testing

### Medium-risk scenario

**Input:**
- Expected delivery: 14 days
- Days in transit: 11
- Normal shipping cost: ₹5,000

**Observed result:**
- Delay risk: Medium
- Recommendations generated: 2
- Delay launch: ₹0
- Secondary supplier: ₹7,500

### High-risk scenario

**Input:**
- Expected delivery: 14 days
- Days in transit: 15
- Normal shipping cost: ₹5,000

**Observed result:**
- Delay risk: High
- Recommendations generated: 3
- Delay launch: ₹0
- Secondary supplier: ₹7,500
- Air freight: ₹12,500

## 4. Decision Tracking

Successfully tested `POST /decisions`.

- Decision ID: 4
- Shipment ID: 101
- Selected option: Air freight
- Estimated cost: ₹12,500

## 5. Outcome Tracking

Successfully tested `POST /outcomes`.

- Outcome ID: 3
- Decision ID: 4
- Actual cost: ₹13,000
- Actual delivery time: 10 days
- Notes: Shipment delivered using air freight

## 6. Important Notes

- Prediction currently uses temporary rule-based logic.
- Recommendation costs and delivery-time reductions are illustrative assumptions.
- These assumptions require business validation.
- The tests documented above were performed manually through Swagger UI.
- The decision evaluation endpoint still requires a separate verification.

## 7. Conclusion

The tested backend endpoints successfully handled health checks, delay-risk prediction, recommendation generation, manager decision recording, and shipment outcome recording.

## 6. Decision Evaluation Testing

Successfully tested `GET /decisions/{decision_id}/evaluation`.

**Test input:**
- Decision ID: 4

**Observed result:**
- Selected option: Air freight
- Estimated cost: ₹12,500
- Actual cost: ₹13,000
- Cost difference: ₹500
- Percentage difference: 4%
- Cost status: Over budget
- Actual delivery time: 10 days

**Result:** Passed. The API successfully compared the estimated decision cost with the recorded actual outcome.

