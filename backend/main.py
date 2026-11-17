from datetime import datetime, timezone
import math
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

try:
    from .database import Base, SessionLocal, engine, get_db
    from .ml_service import predict_shipment_delay
    from .models import Decision, Outcome, Shipment
    from .seed import seed_shipments_if_empty
except ImportError:
    from database import Base, SessionLocal, engine, get_db
    from ml_service import predict_shipment_delay
    from models import Decision, Outcome, Shipment
    from seed import seed_shipments_if_empty


def init_db():
    """Create database tables if missing and seed initial DataCo shipments."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_shipments_if_empty(db)
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


init_db()

app = FastAPI(
    title="SupplyPrescript API",
    description="Backend for supply-chain decision support",
    version="1.2.0"
)

# Allow frontend local development and preview origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:4173",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:4173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def serialize_shipment(item: Shipment) -> dict:
    return {
        "shipment_id": item.shipment_id,
        "order_id": item.order_id,
        "product": item.product,
        "category": item.category,
        "supplier": item.supplier,
        "origin": item.origin,
        "destination": item.destination,
        "shipping_mode": item.shipping_mode,
        "expected_delivery_days": item.expected_delivery_days,
        "days_in_transit": item.days_in_transit,
        "scheduled_shipping_days": item.expected_delivery_days,
        "actual_shipping_days": item.days_in_transit,
        "sales": item.sales,
        "order_value": item.sales,
        "profit": item.profit,
        "status": item.delivery_status,
        "delivery_status": item.delivery_status,
        "late_delivery_risk": item.late_delivery_risk,
        "delay_risk": item.delay_risk,
        "customer_segment": item.customer_segment,
    }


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
def get_shipments(db: Session = Depends(get_db)):
    try:
        records = (
            db.query(Shipment)
            .order_by(Shipment.shipment_id)
            .all()
        )
        return {
            "total": len(records),
            "shipments": [serialize_shipment(item) for item in records]
        }
    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve shipments from database"
        )


class ShipmentPredictionRequest(BaseModel):
    expected_delivery_days: int
    days_in_transit: int
    shipping_mode: Optional[str] = None
    sales: Optional[float] = None
    customer_segment: Optional[str] = None
    market: Optional[str] = None
    order_region: Optional[str] = None
    department_name: Optional[str] = None


@app.post("/predict-delay")
def predict_delay(shipment: ShipmentPredictionRequest):
    try:
        context = {
            "shipping_mode": shipment.shipping_mode,
            "sales": shipment.sales,
            "customer_segment": shipment.customer_segment,
            "market": shipment.market,
            "order_region": shipment.order_region,
            "department_name": shipment.department_name,
        }
        return predict_shipment_delay(
            expected_delivery_days=shipment.expected_delivery_days,
            days_in_transit=shipment.days_in_transit,
            shipment_context=context,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )


class RecommendationRequest(BaseModel):
    expected_delivery_days: int
    days_in_transit: int
    shipping_cost: float
    shipment_id: Optional[int] = None
    delay_risk: Optional[str] = "Medium"


@app.post("/recommendations")
def get_recommendations(req: RecommendationRequest):
    if req.expected_delivery_days <= 0 or req.days_in_transit < 0:
        raise HTTPException(
            status_code=400,
            detail="expected_delivery_days must be > 0 and days_in_transit >= 0"
        )
    if not math.isfinite(req.shipping_cost) or req.shipping_cost < 0:
        raise HTTPException(
            status_code=400,
            detail="shipping_cost must be non-negative"
        )

    expected = req.expected_delivery_days
    elapsed = req.days_in_transit
    cost = req.shipping_cost

    current_delay = max(0, elapsed - expected)
    is_overdue = elapsed > expected

    air_cost = round(cost * 0.65)
    air_saved = max(2, round(expected * 0.35))
    air_new_days = max(1, expected - air_saved)

    supplier_cost = round(cost * 0.35)
    supplier_saved = max(1, round(expected * 0.20))
    supplier_new_days = max(1, expected - supplier_saved)

    sla_cost = 350.0
    sla_saved = 0
    sla_new_days = expected + 2

    recs = [
        {
            "id": "air_freight",
            "name": "Expedited Air Freight",
            "provider": "Apex Priority Air Cargo",
            "description": "Reroute batch to express air corridor to bypass seaport bottlenecks.",
            "estimated_cost": air_cost,
            "transit_reduction_days": air_saved,
            "new_delivery_days": air_new_days,
            "projected_delay_days": max(0, air_new_days - expected),
            "projected_delay_risk": "Low",
            "risk_reduction": "Reduces delay risk to Low (8%)",
            "recommendation_tag": "Fastest Recovery",
            "recommended": is_overdue or req.delay_risk == "High"
        },
        {
            "id": "secondary_supplier",
            "name": "Secondary Regional Supplier",
            "provider": "Midwest Component Hub",
            "description": "Source contingency inventory from regional buffer while standard shipment continues.",
            "estimated_cost": supplier_cost,
            "transit_reduction_days": supplier_saved,
            "new_delivery_days": supplier_new_days,
            "projected_delay_days": max(0, supplier_new_days - expected),
            "projected_delay_risk": "Low",
            "risk_reduction": "Reduces delay risk to Low (18%)",
            "recommendation_tag": "Optimal Balance",
            "recommended": not is_overdue and req.delay_risk != "High"
        },
        {
            "id": "delay_launch",
            "name": "Adjust Milestone / Client SLA",
            "provider": "Customer Operations Team",
            "description": "Formally extend client delivery window by agreed buffer with no freight surcharge.",
            "estimated_cost": sla_cost,
            "transit_reduction_days": sla_saved,
            "new_delivery_days": sla_new_days,
            "projected_delay_days": 2,
            "projected_delay_risk": "Medium",
            "risk_reduction": "Eliminates SLA breach penalty, extends milestone",
            "recommendation_tag": "Lowest Cost",
            "recommended": False
        }
    ]

    return {
        "shipment_id": req.shipment_id,
        "expected_delivery_days": expected,
        "days_in_transit": elapsed,
        "shipping_cost": cost,
        "current_delay_days": current_delay,
        "current_delay_risk": req.delay_risk,
        "total_recommendations": len(recs),
        "recommendations": recs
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
    if not math.isfinite(decision.estimated_cost) or decision.estimated_cost < 0:
        raise HTTPException(
            status_code=400,
            detail="Estimated cost cannot be negative"
        )

    try:
        shipment = (
            db.query(Shipment)
            .filter(Shipment.shipment_id == decision.shipment_id)
            .first()
        )
        if shipment is None:
            raise HTTPException(
                status_code=404,
                detail="Shipment not found"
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
    except HTTPException:
        raise
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to save decision to database"
        )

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
    try:
        records = (
            db.query(Decision)
            .order_by(Decision.decision_id)
            .all()
        )
    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve decisions from database"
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
    if (
        not math.isfinite(outcome.actual_cost)
        or outcome.actual_cost < 0
        or outcome.actual_delivery_days < 0
    ):
        raise HTTPException(
            status_code=400,
            detail="Actual cost and delivery days cannot be negative"
        )

    try:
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

        record = Outcome(
            decision_id=outcome.decision_id,
            actual_cost=outcome.actual_cost,
            actual_delivery_days=outcome.actual_delivery_days,
            notes=outcome.notes
        )

        db.add(record)
        db.commit()
        db.refresh(record)
    except HTTPException:
        raise
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Failed to record outcome to database"
        )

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
    try:
        records = (
            db.query(Outcome)
            .order_by(Outcome.outcome_id)
            .all()
        )
    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve outcomes from database"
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

