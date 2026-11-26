# SupplyPrescript: Closed-Loop Supply Chain Delay Mitigation & Prescriptive Analytics

SupplyPrescript is an enterprise supply chain intelligence and prescriptive analytics platform. It bridges the gap between predictive machine learning delay forecasts and actionable operational interventions by closing the loop: assessing shipment delay risk, generating prescriptive trade-off options, recording manager mitigation decisions, verifying actual post-delivery outcomes, and quantifying verified return on investment (ROI).

---

## 1. System Architecture

SupplyPrescript is engineered as a decoupled, multi-tier full-stack application:

```
+-----------------------------------------------------------------------------------+
|                                 REACT FRONTEND                                     |
|  - Vite + React 18 SPA (Modular Component Hierarchy)                              |
|  - Delay Dashboard & KPI Analytics (Native SVG Visualizations & Exposure Tracks)   |
|  - Prescriptive Trade-Off Comparator & Delay Predictor Simulation Modal            |
|  - Decision Authorization Modal & Decision Log                                     |
|  - Day 1: Outcome Evaluation (Predicted vs Actual Closed-Loop Audit)               |
|  - Day 2: Decision ROI Analytics (Net Benefit & ROI Formulas with Recharts)        |
|  - Day 3: Advanced Shipment & Supplier Analytics (Reliability Matrices & Trends)   |
+-----------------------------------------------------------------------------------+
                                        |  REST APIs (JSON)
                                        v
+-----------------------------------------------------------------------------------+
|                                FASTAPI BACKEND                                    |
|  - REST Endpoints (CORS-enabled, Typed via Pydantic Schemas)                       |
|  - ML Inference Engine (Trained Random Forest Joblib Model & Feature Encoders)     |
|  - Prescriptive Rule Engine (Multi-criteria cost, speed, & SLA optimization)       |
|  - Closed-Loop Analytics Engine (Cost variances, target attainment, ROI)           |
|  - Advanced Analytics Engine (Supplier reliability ratings, logistics spend)      |
+-----------------------------------------------------------------------------------+
                                        |  SQLAlchemy ORM
                                        v
+-----------------------------------------------------------------------------------+
|                             SQLITE PERSISTENT DATABASE                            |
|  - supplyprescript.db (Foreign Keys Enforced, Idempotent DataCo Seeding)          |
|  - Entities: shipments | decisions | outcomes                                      |
+-----------------------------------------------------------------------------------+
```

---

## 2. Technology Stack

### Frontend
- **Framework**: React 18 (Vite build system)
- **Visualizations**: Recharts (Responsive bar, area, donut, line charts) & Custom Interactive SVG Components
- **Icons**: Lucide React
- **Styling**: Modern dark-mode glassmorphic CSS design system with responsive layouts
- **Linter**: Oxlint / ESLint (Zero warnings, zero errors)

### Backend
- **Framework**: Python 3.12 + FastAPI
- **Data Validation**: Pydantic v2
- **ORM & Database**: SQLAlchemy + SQLite (`backend/supplyprescript.db`)
- **Machine Learning**: Scikit-learn, Joblib, NumPy, Pandas (RandomForestClassifier model)
- **Testing**: Pytest, Requests / Starlette TestClient

---

## 3. Installation & Setup

### Prerequisites
- Python 3.10+ (Python 3.12 recommended)
- Node.js 18+ and npm

### Clone & Repository Setup
```bash
git clone <repository_url>
cd SupplyPrescript-Naseema
```

### Backend Setup
1. Open a terminal and navigate to the project directory:
```bash
cd backend
python -m pip install -r requirements.txt
```

### Frontend Setup
1. In a separate terminal or the project root:
```bash
cd frontend
npm install
```

---

## 4. Run Instructions

### Running the Backend Service
From the project root:
```bash
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```
- API Base URL: `http://127.0.0.1:8000`
- Interactive Swagger API Docs: `http://127.0.0.1:8000/docs`
- Health Endpoint: `http://127.0.0.1:8000/health`

### Running the Frontend Application
From the `frontend` folder:
```bash
npm run dev
```
- Application UI: `http://localhost:5173`

---

## 5. API Documentation

| Endpoint | Method | Request Payload | Response / Function |
|---|---|---|---|
| `/health` | `GET` | None | Service & database connectivity status. |
| `/shipments` | `GET` | None | Returns all active shipments serialized from SQLite. |
| `/predict-delay` | `POST` | `{"expected_delivery_days": int, "days_in_transit": int, ...}` | Returns ML delay probability, risk level (`Low`, `Medium`, `High`), and model identifier. |
| `/recommendations` | `POST` | `{"shipment_id": int, "expected_delivery_days": int, "days_in_transit": int, "shipping_cost": float, "delay_risk": str}` | Generates 3 prescriptive mitigation options (Air Freight, Secondary Regional Supplier, SLA Extension). |
| `/decisions` | `POST` | `{"shipment_id": int, "selected_option": str, "estimated_cost": float}` | Persists manager mitigation decision to SQLite. |
| `/decisions` | `GET` | None | Retrieves all authorized decisions. |
| `/outcomes` | `POST` | `{"decision_id": int, "actual_cost": float, "actual_delivery_days": int, "notes": str}` | Records verified post-delivery shipment fulfillment. |
| `/outcomes` | `GET` | None | Retrieves all verified outcome records. |
| `/outcomes/evaluation` | `GET` | None | Day 1 closed-loop metrics (budget attainment, days saved/delayed, net savings). |
| `/analytics/decision-roi` | `GET` | None | Day 2 Decision ROI analytics (expected vs actual cost, net benefit, ROI percentage). |
| `/analytics/cost-comparison` | `GET` | None | Shipment-by-shipment cost breakdown and variance. |
| `/analytics/delivery-performance` | `GET` | None | Expected vs actual transit days and on-time performance. |
| `/analytics/decision-performance` | `GET` | None | Decision success rate aggregated by selected action. |
| `/analytics/shipment-performance` | `GET` | None | Overall delivery statuses, delay risk counts, and completed shipment averages. |
| `/analytics/supplier-performance` | `GET` | None | Supplier volume, on-time rates, and low-sample safeguards. |
| `/analytics/shipping-cost-trends` | `GET` | None | Freight spend, order value brackets, and logistics metrics. |
| `/analytics/shipping-method-comparison` | `GET` | None | Performance comparison across shipping modes. |
| `/analytics/advanced-dashboard` | `GET` | None | Consolidated Day 3 Advanced Analytics payload. |

---

## 6. Testing Instructions

### Run Backend Pytest Suite
From the repository root:
```bash
python -m pytest backend -v
```
*Current test suite: 37 automated tests verifying database idempotency, foreign key integrity, schema validations, predictive inference, prescriptive rules, and analytics accuracy.*

### Run Frontend Linter (Oxlint)
```bash
npm --prefix frontend run lint
```
*Checks for syntax, unused variables, and React hook dependencies (0 errors, 0 warnings).*

### Run Production Build Test
```bash
npm --prefix frontend run build
```
*Verifies Vite module transformation, CSS minification, and production bundling.*

---

## 7. Key Project Modules & Features

### 1. Main Dashboard & Shipment Ledger
- **Pipeline KPI Cards**: Real-time order counts, high delay risk orders, and financial value exposure tracking.
- **Interactive Shipment Ledger**: Multi-column sorting, free-text search across 6 fields, risk filtering, and CSV export.
- **Shipment Inspection Modal**: Deep-dive inspection showing route hubs, customer segments, scheduled days, and instant live ML risk assessment.

### 2. Prescriptive Decision Engine
- **Prescriptive Trade-Off Comparator**: Dynamic comparison across Expedited Air Freight, Secondary Regional Supplier, and SLA Extension.
- **Decision Authorization Modal**: Secure modal requiring manager approval, customized cost adjustments, and notes with duplicate submission prevention.

### 3. Day 1: Outcome Evaluation (Closed-Loop Auditing)
- Audits authorized decisions against verified delivery reality.
- Compares expected cost with actual cost and scheduled delivery days with actual transit duration.
- Classifies outcomes into transparent verdicts: Under Budget & On Time, Cost Overrun & Delayed, etc.

### 4. Day 2: Decision ROI Analytics
- Quantifies financial ROI using verified net benefit divided by investment expenditure:
  $$\text{ROI (\%)} = \left(\frac{\text{Verified Net Benefit}}{\text{Investment Cost}}\right) \times 100$$
- Monthly cost comparison charts and performance by selected mitigation action.

### 5. Day 3: Advanced Shipment & Supplier Analytics
- **Shipment Status Distribution**: Donut and bar charts tracking Advance shipping, On time, Late delivery, and Cancelled shipments.
- **Supplier Performance Matrix**: Evaluates supplier volume, transit days, and on-time percentages with a *Low Sample Size (< 3 shipments)* safeguard flag to prevent ranking distortions.
- **Logistics Spend Breakdown**: Spend distribution across 5 order value brackets and shipping method comparisons.

---

## 8. End-to-End Demo Walkthrough Sequence

For live project demonstrations, follow this verified 7-step sequence:

1. **Open Dashboard**:
   - Navigate to `http://localhost:5173`.
   - Observe the live status pill (`FastAPI Backend Online`) and pipeline KPIs (25 monitored shipments).
2. **Select Target Shipment**:
   - In the shipment table, filter by `HIGH` risk or search for `Apparel (Pacific Asia)`.
   - Click the row to open the **Shipment Details Modal**.
3. **Run Delay Prediction**:
   - Observe the ML delay prediction result (`High Risk`, 78.1% probability via RandomForestClassifier).
4. **Generate Recommendations**:
   - Click **Prescribe & Compare Options** to navigate to the **Prescriptive Trade-offs** tab.
   - Review the trade-off cards comparing extra costs, transit reductions, and recommendation tags.
5. **Authorize Decision**:
   - Click **Select & Authorize Action** on the recommended strategy (e.g., *Expedited Air Freight*).
   - Enter negotiated cost and notes, then click **Authorize & Save Decision**.
   - Verify the decision immediately appears in the **Decision Log** tab.
6. **Record Shipment Outcome**:
   - Navigate to the **Outcome Evaluation** tab.
   - Click **Log Actual Outcome** on the decision, input verified actual cost and delivery days, and save.
   - Confirm the outcome status badge updates to **Verified Outcome**.
7. **Review ROI & Advanced Analytics**:
   - Click **Decision ROI** tab: observe the updated Net Benefit and ROI % calculation.
   - Click **Advanced Analytics** tab: review the supplier reliability rating, scheduled vs actual days, and cost distributions.
