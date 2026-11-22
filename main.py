
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent / "data_engineering"))

from predict import predict_order, InvalidInputError

from services.optimization_service import (
    generate_recommendations,
    LOW_MEDIUM,
    MEDIUM_HIGH
)
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timezone
from typing import Literal

from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from database import Base, engine, get_db
from models import Decision, Outcome


# Create database tables automatically if they do not exist.
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="SupplyPrescript API",
    description="Backend for supply-chain decision support",
    version="1.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Sample shipment data remains hardcoded for now.
shipments = [
    {
        "shipment_id": 101,
        "product": "Microchips",
        "supplier": "Supplier A",
        "expected_delivery_days": 14,
        "shipping_cost": 5000
    },
    {
        "shipment_id": 102,
        "product": "Laptop Parts",
        "supplier": "Supplier B",
        "expected_delivery_days": 7,
        "shipping_cost": 2000
    }
]


@app.get("/")
def home():
    return {"message": "SupplyPrescript backend is running!"}


@app.get("/health")
def health_check(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        return {"status": "healthy", "database": "connected"}
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed"
        )


@app.get("/shipments")
def get_shipments():
    return {
        "total": len(shipments),
        "shipments": shipments
    }


class RecommendationRequest(BaseModel):
    shipping_mode: str
    market: str
    order_region: str
    customer_segment: str
    order_date: str
    n_items: int
    total_quantity: int
    total_sales: float
    total_discount: float
    total_order_value: float
    total_profit: float

    expected_delivery_days: int
    days_in_transit: int
    normal_shipping_cost: float


# ML-based delay prediction endpoint.
@app.post("/predict-delay")
def predict_delay(order: dict):
    try:
        return predict_order(order)
    except InvalidInputError as error:
        raise HTTPException(
            status_code=422,
            detail={
                "field": error.field,
                "message": str(error)
            }
        )


class DecisionRequest(BaseModel):
    shipment_id: int
    selected_option: Literal[
        "air_freight",
        "secondary_supplier",
        "delay_launch"
    ]
    estimated_cost: float
    estimated_delivery_days: int


# Existing recommendation endpoint.
# It continues using the rule-based prediction service for now.

@app.post("/recommendations")
def get_recommendations(request: RecommendationRequest):
    try:
        # Step 1: Prepare the 11 ML input fields.
        order = {
            "shipping_mode": request.shipping_mode,
            "market": request.market,
            "order_region": request.order_region,
            "customer_segment": request.customer_segment,
            "order_date": request.order_date,
            "n_items": request.n_items,
            "total_quantity": request.total_quantity,
            "total_sales": request.total_sales,
            "total_discount": request.total_discount,
            "total_order_value": request.total_order_value,
            "total_profit": request.total_profit
        }

        # Step 2: Predict delay using the ML model.
        prediction = predict_order(order)

        # Step 3: Classify risk using the agreed thresholds.
        probability = prediction["late_probability"]

        if probability < LOW_MEDIUM:
            delay_risk = "Low"
        elif probability < MEDIUM_HIGH:
            delay_risk = "Medium"
        else:
            delay_risk = "High"

        prediction["delay_risk"] = delay_risk

        # Step 4: Generate optimization recommendations.
        optimization = generate_recommendations(
            delay_risk,
            request.normal_shipping_cost,
            request.expected_delivery_days,
            request.days_in_transit
        )

        # Step 5: Return combined results.
        return {
            "prediction": prediction,
            "optimization": optimization
        }

    except InvalidInputError as error:
        raise HTTPException(
            status_code=422,
            detail={
                "field": error.field,
                "message": str(error)
            }
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )



@app.post("/decisions")
def save_decision(
    decision: DecisionRequest,
    db: Session = Depends(get_db)
):
    if not any(
        item["shipment_id"] == decision.shipment_id
        for item in shipments
    ):
        raise HTTPException(
            status_code=404,
            detail="Shipment not found"
        )

    if decision.estimated_cost < 0:
        raise HTTPException(
            status_code=400,
            detail="Estimated cost cannot be negative"
        )

    if decision.estimated_delivery_days <= 0:
        raise HTTPException(
            status_code=400,
            detail="Estimated delivery days must be greater than zero"
        )

    record = Decision(
        shipment_id=decision.shipment_id,
        selected_option=decision.selected_option,
        estimated_cost=decision.estimated_cost,
        estimated_delivery_days=decision.estimated_delivery_days,
        recorded_at=datetime.now(timezone.utc).isoformat()
    )

    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "message": "Manager decision saved successfully",
        "decision": {
            "decision_id": record.decision_id,
            "shipment_id": record.shipment_id,
            "selected_option": record.selected_option,
            "estimated_cost": record.estimated_cost,
            "estimated_delivery_days": record.estimated_delivery_days,
            "recorded_at": record.recorded_at
        }
    }


@app.get("/decisions")
def get_decisions(db: Session = Depends(get_db)):
    records = (
        db.query(Decision)
        .order_by(Decision.decision_id)
        .all()
    )

    return {
        "total": len(records),
        "decisions": [
            {
                "decision_id": item.decision_id,
                "shipment_id": item.shipment_id,
                "selected_option": item.selected_option,
                "estimated_cost": item.estimated_cost,
                "estimated_delivery_days": item.estimated_delivery_days,
                "recorded_at": item.recorded_at
            }
            for item in records
        ]
    }


class OutcomeRequest(BaseModel):
    decision_id: int
    actual_cost: float
    actual_delivery_days: int
    notes: str = ""


@app.post("/outcomes")
def record_outcome(
    outcome: OutcomeRequest,
    db: Session = Depends(get_db)
):
    decision = (
        db.query(Decision)
        .filter(Decision.decision_id == outcome.decision_id)
        .first()
    )

    if decision is None:
        raise HTTPException(
            status_code=404,
            detail="Decision not found"
        )

    if outcome.actual_cost < 0 or outcome.actual_delivery_days < 0:
        raise HTTPException(
            status_code=400,
            detail="Actual cost and delivery days cannot be negative"
        )

    record = Outcome(
        decision_id=outcome.decision_id,
        actual_cost=outcome.actual_cost,
        actual_delivery_days=outcome.actual_delivery_days,
        notes=outcome.notes
    )

    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "message": "Shipment outcome recorded successfully",
        "outcome": {
            "outcome_id": record.outcome_id,
            "decision_id": record.decision_id,
            "actual_cost": record.actual_cost,
            "actual_delivery_days": record.actual_delivery_days,
            "notes": record.notes
        }
    }


@app.get("/outcomes")
def get_outcomes(db: Session = Depends(get_db)):
    records = (
        db.query(Outcome)
        .order_by(Outcome.outcome_id)
        .all()
    )

    return {
        "total": len(records),
        "outcomes": [
            {
                "outcome_id": item.outcome_id,
                "decision_id": item.decision_id,
                "actual_cost": item.actual_cost,
                "actual_delivery_days": item.actual_delivery_days,
                "notes": item.notes
            }
            for item in records
        ]
    }


@app.get("/decisions/{decision_id}/evaluation")
def evaluate_decision(
    decision_id: int,
    db: Session = Depends(get_db)
):
    decision = (
        db.query(Decision)
        .filter(Decision.decision_id == decision_id)
        .first()
    )

    if decision is None:
        raise HTTPException(
            status_code=404,
            detail="Decision not found"
        )

    outcome = (
        db.query(Outcome)
        .filter(Outcome.decision_id == decision_id)
        .order_by(Outcome.outcome_id)
        .first()
    )

    if outcome is None:
        raise HTTPException(
            status_code=404,
            detail="No outcome recorded for this decision"
        )

    # Cost evaluation.
    cost_difference = outcome.actual_cost - decision.estimated_cost

    percentage_difference = (
        (cost_difference / decision.estimated_cost) * 100
        if decision.estimated_cost > 0
        else None
    )

    # Delivery evaluation.
    delivery_difference = None
    delivery_status = "Unavailable"

    if decision.estimated_delivery_days is not None:
        delivery_difference = (
            outcome.actual_delivery_days
            - decision.estimated_delivery_days
        )

        delivery_status = (
            "Slower than estimated"
            if delivery_difference > 0
            else "Faster than estimated"
            if delivery_difference < 0
            else "On time"
        )

    return {
        "decision_id": decision_id,
        "selected_option": decision.selected_option,

        "estimated_cost": decision.estimated_cost,
        "actual_cost": outcome.actual_cost,
        "cost_difference": round(cost_difference, 2),
        "percentage_difference": (
            round(percentage_difference, 2)
            if percentage_difference is not None
            else None
        ),
        "cost_status": (
            "Over budget"
            if cost_difference > 0
            else "Under budget"
            if cost_difference < 0
            else "On budget"
        ),

        "estimated_delivery_days": decision.estimated_delivery_days,
        "actual_delivery_days": outcome.actual_delivery_days,
        "delivery_difference_days": delivery_difference,
        "delivery_status": delivery_status
    }
