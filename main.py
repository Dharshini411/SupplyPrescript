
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


class ShipmentPredictionRequest(BaseModel):
    expected_delivery_days: int
    days_in_transit: int


@app.post("/predict-delay")
def predict_delay(shipment: ShipmentPredictionRequest):
    expected = shipment.expected_delivery_days
    elapsed = shipment.days_in_transit

    if expected <= 0 or elapsed < 0:
        raise HTTPException(
            status_code=400,
            detail="Enter valid delivery days"
        )

    if elapsed >= expected:
        risk = "High"
        message = "Shipment may be delayed"
    elif elapsed >= expected * 0.75:
        risk = "Medium"
        message = "Shipment is approaching its delivery deadline"
    else:
        risk = "Low"
        message = (
            "Shipment is currently within its expected delivery time"
        )

    return {
        "expected_delivery_days": expected,
        "days_in_transit": elapsed,
        "delay_risk": risk,
        "message": message
    }


class DecisionRequest(BaseModel):
    shipment_id: int
    selected_option: Literal[
        "air_freight",
        "secondary_supplier",
        "delay_launch"
    ]
    estimated_cost: float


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

    record = Decision(
        shipment_id=decision.shipment_id,
        selected_option=decision.selected_option,
        estimated_cost=decision.estimated_cost,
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
    # Find the manager's decision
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

    # Find the recorded actual outcome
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

    # Compare estimated and actual costs
    cost_difference = outcome.actual_cost - decision.estimated_cost

    percentage_difference = (
        (cost_difference / decision.estimated_cost) * 100
        if decision.estimated_cost > 0
        else None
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
        "actual_delivery_days": outcome.actual_delivery_days
    }

