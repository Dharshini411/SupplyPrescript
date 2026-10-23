
from fastapi import FastAPI
from pydantic import BaseModel
from fastapi import FastAPI, HTTPException

app = FastAPI(
    title="SupplyPrescript API",
    description="Backend for supply-chain decision support",
    version="1.0.0"
)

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
def health_check():
    return {"status": "healthy"}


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
        return {"error": "Enter valid delivery days"}

    if elapsed >= expected:
        risk = "High"
        message = "Shipment may be delayed"
    elif elapsed >= expected * 0.75:
        risk = "Medium"
        message = "Shipment is approaching its delivery deadline"
    else:
        risk = "Low"
        message = "Shipment is currently within its expected delivery time"

    return {
        "expected_delivery_days": expected,
        "days_in_transit": elapsed,
        "delay_risk": risk,
        "message": message
    }



from typing import Literal
from datetime import datetime, timezone


class DecisionRequest(BaseModel):
    shipment_id: int
    selected_option: Literal["air_freight", "secondary_supplier", "delay_launch"]
    estimated_cost: float


decisions = []


@app.post("/decisions")
def save_decision(decision: DecisionRequest):
    record = {
        "decision_id": len(decisions) + 1,
        "shipment_id": decision.shipment_id,
        "selected_option": decision.selected_option,
        "estimated_cost": decision.estimated_cost,
        "recorded_at": datetime.now(timezone.utc).isoformat()
    }

    decisions.append(record)

    return {
        "message": "Manager decision saved successfully",
        "decision": record
    }


@app.get("/decisions")
def get_decisions():
    return {
        "total": len(decisions),
        "decisions": decisions
    }


class OutcomeRequest(BaseModel):
    decision_id: int
    actual_cost: float
    actual_delivery_days: int
    notes: str = ""


outcomes = []


@app.post("/outcomes")
def record_outcome(outcome: OutcomeRequest):
    if not any(
        d["decision_id"] == outcome.decision_id
        for d in decisions
    ):
        raise HTTPException(
            status_code=404,
            detail="Decision not found"
        )

    record = {
        "outcome_id": len(outcomes) + 1,
        "decision_id": outcome.decision_id,
        "actual_cost": outcome.actual_cost,
        "actual_delivery_days": outcome.actual_delivery_days,
        "notes": outcome.notes
    }

    outcomes.append(record)

    return {
        "message": "Shipment outcome recorded successfully",
        "outcome": record
    }


@app.get("/outcomes")
def get_outcomes():
    return {
        "total": len(outcomes),
        "outcomes": outcomes
    }

