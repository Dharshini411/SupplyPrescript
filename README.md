# SupplyPrescript: Closed-Loop Prescriptive Analytics

  Moving beyond passive delay predictions to mathematically optimized actions and continuous outcome learning
## OVERVIEW 

   Standard supply-chain dashboards tell operators what might go wrong (e.g., predicting a shipment delay), leaving managers to manually figure out the best response—and rarely recording whether their chosen action actually worked.
   
SupplyPrescript is a closed-loop prescriptive analytics application that predicts shipment disruptions, runs linear optimization to recommend the top three cost-vs-speed recovery options, writes user decisions back to the operational database, and evaluates actual outcomes to continuously recalibrate future recommendations.

## BUSINESS PROBLEM & SOLUTION

- The Problem : Predictive models alone create alert fatigue without actionable guidance, and read-only BI dashboards fail to capture real-world decision outcomes.
- The Solution : When a potential delay (e.g., a 14-day semiconductor shipment delay) is predicted, SupplyPrescript automatically solves a constrained optimization problem to present three ranked alternatives:
  - Option A : Expedite via Air Freight (fastest recovery, higher freight cost)
  - Option B : Source from a secondary supplier (moderate cost premium, balanced lead time)
  - Option C : Adjust downstream production schedule (zero extra freight cost, controlled delivery shift)
  
- When the manager clicks Execute Decision, the system writes the choice back to the database, tracks actual vs. predicted costs over time, and feeds discrepancies back into model retraining.

## SYSTEM ARCHITECTURE 

[ Historical & Live Supply Chain Data (SQL / Warehouse) ]
         │
         ▼
[ Predictive Engine (XGBoost / LightGBM) ] ──► Predicts delay probability & duration
         │
         ▼
[ Prescriptive Solver (SciPy / PuLP) ] ───────► Generates 3 constraint-checked options
         │
         ▼
[ Operational Decision UI (React / Retool) ] ──► Manager reviews trade-offs & executes
         │
         ▼  (Write-Back via FastAPI)
[ Operational Database & Feedback Loop ] ─────► Compares Predicted vs. Actual ROI & retrains

## KEY FEATURES 

- Delay Risk & Duration Forecasting : Uses gradient-boosted trees (XGBoost / LightGBM) trained on historical lead times to flag disruptions early.
- Constraint-Checked Linear Optimization : Uses SciPy / PuLP to compute mathematically optimal mitigation plans that never violate hard budget, inventory, or capacity constraints.
- Bidirectional Write-Back Architecture : FastAPI transactional endpoints record user decisions directly from the UI into the operational database.
- Closed-Loop Decision ROI Tracking : Evaluates predicted costs against actual realized costs (e.g., flagging if expedited freight exceeded estimates) and updates optimization weights and model training pipelines.

## TECH STACK 

- Machine Learning & Optimization : Python, XGBoost, LightGBM, SciPy, PuLP, Pandas, NumPy
- Backend & Write-Back API : FastAPI, SQL
- Operational Dashboard : React / Retool
- Collaboration & DevOps : Git, GitHub (Project Planning, Integration, Testing)

## MY ROLE & CONTRIBUTIONS(Team Lead)

Led a six-member team across data engineering, machine learning, optimization, backend, and frontend workstreams:

- Translated business requirements into a structured execution plan and led sprint coordination across all workstreams.
- Managed GitHub collaboration, pull request reviews, and cross-module code integration.
- Coordinated end-to-end validation testing—verifying constraint compliance in the optimization solver and database write-back integrity.

## HOW TO RUN LOCALLY 

1. Clone the repository:

      git clone https://github.com/Dharshini411/supplyprescript.git
      cd supplyprescript
3. Install Python dependencies:
   
      pip install -r requirements.txt

4. Run the FastAPI backend & optimization service:
 
      uvicorn backend.main:app --reload
5. Start the operational UI:

      Follow the frontend configuration instructions in /frontend (or connect your Retool workspace to the FastAPI endpoints).
   
