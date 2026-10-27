SupplyPrescript – System Architecture

1. Purpose

This document describes the planned architecture of SupplyPrescript, a supply chain delay prediction and closed-loop prescriptive analytics project.

The architecture separates data preparation, prediction, optimization, application services, and decision tracking into distinct components.

2. System Components

2.1 Data Layer

- Uses the DataCo Smart Supply Chain dataset as the initial data source.
- Stores raw data separately from cleaned and prepared data.
- Validates data types, missing values, duplicate records, and feature suitability.

2.2 Data Processing Layer

- Cleans and transforms shipment records.
- Selects features available at the time a prediction is made.
- Prepares data for exploratory analysis and model development.

2.3 Prediction Layer

- Uses a machine learning classification model to estimate shipment delay risk.
- Evaluates performance using suitable classification metrics.
- Avoids using actual delivery outcomes as prediction inputs.

2.4 Optimization Layer

- Evaluates alternative shipment actions using defined business constraints.
- Considers relevant factors such as cost, expected delivery time, and available resources.
- Returns feasible alternatives for a decision-maker to review.

2.5 Backend API Layer

- A planned FastAPI service will connect prediction and optimization components.
- It will validate requests and return structured responses.
- API endpoints will be defined as implementation progresses.

2.6 User Interface Layer

- A planned dashboard will display shipment information, predicted risk, and alternative actions.
- Users will be able to review available options and record a selected action.

2.7 Decision Tracking and Feedback

- Stores the selected action and relevant decision details.
- Records actual outcomes when they become available.
- Supports evaluation of whether decisions improved shipment performance.

3. Planned Data Flow

1. Shipment data is collected and validated.
2. Data is cleaned and transformed into model-ready features.
3. The prediction model estimates shipment delay risk.
4. The optimization component evaluates feasible alternative actions.
5. The dashboard presents the prediction and alternatives.
6. A decision-maker selects an action.
7. The selected action and later outcome are recorded for evaluation.

4. Architecture Principles

- Modularity: Keep data processing, prediction, optimization, and application logic separate.
- Data quality: Validate inputs before modeling.
- Leakage prevention: Do not use information unavailable at prediction time.
- Traceability: Record decisions and actual outcomes.
- Maintainability: Use Git branches and pull requests to review changes.

5. Current Status

This architecture is a design proposal. Components, APIs, database choices, and deployment details will be confirmed as implementation progresses.

6. Next Steps

- Finalize data preparation and feature definitions.
- Establish a baseline delay prediction model.
- Define optimization constraints and objectives.
- Design API request and response formats.
- Plan the decision-tracking data structure.
- Test integration between components.
