SupplyPrescript

Supply Chain Delay Prediction and Closed-Loop Prescriptive Analytics

1. Project Overview

SupplyPrescript is a supply chain analytics project designed to predict potential shipment delays and help decision-makers evaluate alternative shipment actions. The project aims to connect predictive analytics with optimization and feedback tracking.

2. Project Objectives

- Analyze supply chain shipment data.
- Identify factors associated with shipment delays.
- Develop a machine learning model to predict shipment delay risk.
- Explore alternative shipment actions based on business constraints.
- Record selected decisions and evaluate actual outcomes to support continuous improvement.

3. Key Features (Planned)

- Data Analysis: Inspect, clean, and prepare shipment data.
- Delay Prediction: Estimate shipment delay risk using machine learning.
- Prescriptive Analytics: Explore alternative actions considering cost, time, and operational constraints.
- Decision Tracking: Record selected actions and their outcomes.
- Performance Evaluation: Compare predicted risks with actual results.

4. Dataset

The project uses the DataCo Smart Supply Chain for Big Data Analysis dataset from Kaggle.

Dataset source: https://www.kaggle.com/datasets/shashwatwork/dataco-smart-supply-chain-for-big-data-analysis

Main file: "DataCoSupplyChainDataset.csv"

The dataset will be inspected for missing values, duplicate records, data types, and suitable modeling features. Information that would only be available after shipment delivery will be excluded from prediction inputs to reduce data leakage.

5. Planned Technology Stack

- Programming: Python
- Data Analysis: Pandas, NumPy
- Machine Learning: Scikit-learn and suitable classification algorithms
- Optimization: SciPy or PuLP
- Backend: FastAPI
- Database: PostgreSQL or another suitable database
- Version Control: Git and GitHub

The final technology choices may be refined during development.

6. Project Workflow

1. Dataset inspection and data cleaning.
2. Exploratory data analysis and feature selection.
3. Shipment delay prediction model development.
4. Optimization of alternative shipment actions.
5. Backend and user interface integration.
6. Decision and outcome tracking.
7. Testing, evaluation, and documentation.

7. Team Responsibilities

- Dharshini Gandhamaneni: Team Lead, GitHub coordination, integration, testing coordination, and documentation.
- Ansh Verma: Data engineering and data preparation.
- Adhyayan Pandey: Machine learning and delay prediction.
- Animesh Singh: Optimization and alternative shipment actions.
- Om Umesh Chhabile: Backend development and API integration.
- Shaik Naseema: Frontend development and dashboard.

8. Repository Structure

SupplyPrescript/
├── data/
├── docs/
│   ├── project_plan.md
│   ├── dataset_inspection.md
│   ├── data_dictionary.md
│   └── data_quality_report.md
└── README.md

Additional source-code and testing folders will be added as development progresses.

9. Current Status

The project is in its initial planning and dataset inspection phase. Documentation and data preparation are being organized before model development and system integration.

10. Collaboration

Team members will work on separate branches, make meaningful commits, and submit pull requests for review before merging changes into the "main" branch.

---

SupplyPrescript — Turning shipment predictions into actionable supply chain decisions.
