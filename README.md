# SupplyPrescript

### AI-Based Shipment Delay Prediction and Prescriptive Analytics



## 1. Project Overview



SupplyPrescript is a supply-chain decision-support system designed to predict shipment delays, generate recovery recommendations, record managerial decisions, and evaluate actual shipment outcomes.



It combines machine learning-based delay prediction with a rule-based recommendation engine to support proactive shipment management.



## 2. Project Objectives



- Predict shipment delay probability using historical order data.

- Classify shipment risk into Low, Medium, and High categories.

- Generate shipment recovery recommendations.

- Record managerial decisions and estimated costs.

- Track actual shipment costs and delivery durations.

- Evaluate decisions by comparing estimated and actual outcomes.



## 3. Key Features



- Machine learning-based shipment delay prediction.

- Three-level delay risk classification.

- Rule-based recovery recommendations.

- REST API developed using FastAPI.

- SQLite database integration using SQLAlchemy.

- Decision and outcome tracking.

- Cost and delivery performance evaluation.

- Input validation and error handling.

- Automated API and service tests.

- Interactive API documentation using Swagger UI.



## 4. Technology Stack



| Area | Technologies |

|---|---|

| Programming Language | Python |

| Backend Framework | FastAPI |

| Machine Learning | Scikit-learn |

| Data Processing | Pandas, NumPy |

| Model Serialization | Joblib |

| Data Visualization | Matplotlib |

| Database | SQLite |

| ORM | SQLAlchemy |

| Validation | Pydantic |

| Testing | Python unittest |

| Version Control | Git and GitHub |



## 5. System Workflow



1. **Predict:** Estimate shipment delay probability using the trained ML model.

2. **Classify:** Assign Low, Medium, or High delay risk.

3. **Recommend:** Generate recovery options based on predicted risk.

4. **Decide:** Record the selected recovery option and estimated cost.

5. **Track:** Record actual shipment cost and delivery duration.

6. **Evaluate:** Compare estimated and actual performance.



## 6. Machine Learning Integration



The trained shipment delay prediction model is maintained in the `data_engineering` module.



The backend accesses the model through `predict.py`.



Prediction outputs include:

- Late probability.

- Predicted late status.



Risk classification:



| Risk Category | Probability |

|---|---|

| Low | Below 0.60 |

| Medium | 0.60 to below 0.90 |

| High | 0.90 and above |



The model uses a probability threshold of 0.5 to determine the `predicted_late` boolean. The backend separately classifies risk as Low, Medium, or High using the thresholds above.

The model provides a risk estimate, not a guarantee that a shipment will be delayed.



## 7. Recommendation Engine



The recommendation service generates recovery options based on predicted risk:



- Low risk: 0 recommendations.

- Medium risk: 2 recommendations.

- High risk: 3 recommendations.



The service also validates shipment inputs, including shipping costs and delivery-related values.



**Note:** Current recommendation costs and estimated delay reductions are illustrative rule-based assumptions, not validated operational estimates.



## 8. API Endpoints



| Method | Endpoint | Description |

|---|---|---|

| GET | `/` | API welcome |

| GET | `/health` | Health and database check |

| GET | `/shipments` | Retrieve shipment information |

| POST | `/predict-delay` | Predict shipment delay using the trained ML model |
| POST | `/recommendations` | Predict delay risk and generate recommendations |

| POST | `/decisions` | Record a managerial decision |

| GET | `/decisions` | Retrieve recorded decisions |

| POST | `/outcomes` | Record actual shipment outcomes |

| GET | `/outcomes` | Retrieve recorded outcomes |

| GET | `/decisions/{decision_id}/evaluation` | Evaluate decision performance |



## 9. Swagger API Documentation



After starting the application, open:



`http://127.0.0.1:8000/docs`



Swagger UI allows interactive testing of API endpoints.



## 10. Project Structure



```text

SupplyPrescript/

â”œâ”€â”€ data_engineering/

â”‚   â”œâ”€â”€ docs/

â”‚   â”œâ”€â”€ models/

â”‚   â”œâ”€â”€ eda.py

â”‚   â”œâ”€â”€ features.py

â”‚   â”œâ”€â”€ predict.py

â”‚   â”œâ”€â”€ prepare_data.py

â”‚   â”œâ”€â”€ train_models.py

â”‚   â””â”€â”€ requirements.txt

â”œâ”€â”€ services/

â”‚   â”œâ”€â”€ optimization_service.py

â”‚   â””â”€â”€ prediction_service.py

â”œâ”€â”€ tests/

â”‚   â”œâ”€â”€ test_api.py

â”‚   â”œâ”€â”€ test_optimization_service.py

â”‚   â””â”€â”€ test_prediction_service.py

â”œâ”€â”€ database.py

â”œâ”€â”€ main.py

â”œâ”€â”€ models.py

â”œâ”€â”€ requirements.txt

â”œâ”€â”€ API_DOCUMENTATION.md

â””â”€â”€ README.md

```



## 11. Installation and Setup



### Prerequisites



- Python 3.10 or later.

- Git.

- pip.



### Step 1: Clone the repository



```bash

git clone https://github.com/Dharshini411/SupplyPrescript.git

cd SupplyPrescript

```



### Step 2: Create a virtual environment



```bash

python -m venv .venv

```



Activate on Windows:



```powershell

.\.venv\Scripts\Activate.ps1

```



### Step 3: Install backend dependencies



```bash

python -m pip install -r requirements.txt

```



### Step 4: Install machine learning dependencies



```bash

python -m pip install -r data_engineering/requirements.txt

python -m pip install joblib

```



### Step 5: Start the application



```bash

uvicorn main:app --reload

```



The API will be available at:



`http://127.0.0.1:8000`



The SQLite database is created locally when the application initializes its database tables.



## 12. Running Automated Tests



Run the complete test suite from the project root:



```bash

python -m unittest discover -s tests -v

```



Tests cover API behavior, request validation, error handling, prediction services, recommendation logic, and decision evaluation.



## 13. Current Implementation Status



| Component | Status |

|---|---|

| FastAPI backend | Implemented |

| SQLite database integration | Implemented |

| ML delay prediction integration | Implemented |

| Risk classification | Implemented |

| Rule-based recovery recommendations | Implemented |

| Decision recording | Implemented |

| Outcome recording | Implemented |

| Cost evaluation | Implemented |

| Delivery performance evaluation | Implemented |

| Automated tests | Implemented |

| Production deployment | Not covered |



## 14. Limitations and Future Improvements



- Validate recommendation costs against real operational data.

- Improve the recommendation engine using optimization techniques.

- Monitor and improve model performance.

- Develop a frontend dashboard.

- Add authentication and role-based access control.

- Deploy the backend in a production environment.

- Explore automated model retraining and feedback mechanisms.



## 15. Contributors



Developed collaboratively across data engineering, predictive analytics, backend development, and decision-support functionality.



---



**SupplyPrescript â€” Predict shipment delays, recommend recovery actions, and evaluate supply-chain decisions.**
