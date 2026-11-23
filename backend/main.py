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
    from .seed import seed_shipments_if_empty, seed_sample_decisions_if_empty
except ImportError:
    from database import Base, SessionLocal, engine, get_db
    from ml_service import predict_shipment_delay
    from models import Decision, Outcome, Shipment
    from seed import seed_shipments_if_empty, seed_sample_decisions_if_empty


def init_db():
    """Create database tables if missing and seed initial DataCo shipments and sample decisions."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_shipments_if_empty(db)
        seed_sample_decisions_if_empty(db)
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


OPTION_DISPLAY_NAMES = {
    "air_freight": "Expedited Air Freight",
    "secondary_supplier": "Secondary Regional Supplier",
    "delay_launch": "Adjust Milestone / Client SLA"
}


@app.get("/outcomes/evaluation")
@app.get("/evaluation")
def get_outcome_evaluation(db: Session = Depends(get_db)):
    """
    Day 1 Outcome Evaluation Endpoint.
    Computes closed-loop analytics comparing authorized decisions with actual verified outcomes.
    Evaluates cost variance, schedule variance, strategy effectiveness, and target attainment.
    """
    try:
        decisions = db.query(Decision).order_by(Decision.decision_id.desc()).all()
        outcomes = db.query(Outcome).order_by(Outcome.outcome_id.desc()).all()
        shipments = {s.shipment_id: s for s in db.query(Shipment).all()}
    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve outcome evaluation data from database"
        )

    outcomes_by_decision = {o.decision_id: o for o in outcomes}

    total_decisions = len(decisions)
    total_outcomes = len(outcomes)
    pending_count = max(0, total_decisions - total_outcomes)
    evaluation_rate_pct = round((total_outcomes / total_decisions * 100), 1) if total_decisions > 0 else 0.0

    total_authorized_cost = sum(float(d.estimated_cost or 0) for d in decisions)
    total_verified_budget = sum(
        float(d.estimated_cost or 0)
        for d in decisions
        if d.decision_id in outcomes_by_decision
    )
    total_actual_cost = sum(float(o.actual_cost or 0) for o in outcomes)
    net_cost_savings = round(total_verified_budget - total_actual_cost, 2)
    savings_variance_pct = (
        round((abs(net_cost_savings) / total_verified_budget * 100), 1)
        if total_verified_budget > 0
        else 0.0
    )

    on_time_count = 0
    total_days_saved = 0
    total_days_delayed = 0
    successful_decisions_count = 0

    strategy_stats = {
        opt_key: {
            "key": opt_key,
            "name": opt_name,
            "decisions_count": 0,
            "evaluated_count": 0,
            "total_authorized_cost": 0.0,
            "total_actual_cost": 0.0,
            "net_savings": 0.0,
            "on_time_count": 0,
            "success_rate_pct": 0.0
        }
        for opt_key, opt_name in OPTION_DISPLAY_NAMES.items()
    }

    evaluations_list = []

    for dec in decisions:
        shipment = shipments.get(dec.shipment_id)
        outcome = outcomes_by_decision.get(dec.decision_id)

        opt_key = dec.selected_option
        if opt_key in strategy_stats:
            strategy_stats[opt_key]["decisions_count"] += 1
            strategy_stats[opt_key]["total_authorized_cost"] += float(dec.estimated_cost or 0)

        est_cost = float(dec.estimated_cost or 0)
        scheduled_days = int(shipment.expected_delivery_days) if shipment else 14

        has_outcome = outcome is not None
        act_cost = float(outcome.actual_cost) if has_outcome else None
        act_days = int(outcome.actual_delivery_days) if has_outcome else None
        cost_diff = round(act_cost - est_cost, 2) if has_outcome else None
        cost_diff_pct = (
            round((abs(cost_diff) / est_cost * 100), 1)
            if has_outcome and est_cost > 0
            else 0.0
        )
        time_diff = (act_days - scheduled_days) if has_outcome else None

        cost_target_met = has_outcome and (act_cost <= est_cost)
        time_target_met = has_outcome and (act_days <= scheduled_days)

        if has_outcome:
            if opt_key in strategy_stats:
                strategy_stats[opt_key]["evaluated_count"] += 1
                strategy_stats[opt_key]["total_actual_cost"] += act_cost
                if time_target_met:
                    strategy_stats[opt_key]["on_time_count"] += 1

            if time_target_met:
                on_time_count += 1
                total_days_saved += max(0, scheduled_days - act_days)
            else:
                total_days_delayed += max(0, act_days - scheduled_days)

            if cost_target_met or time_target_met:
                successful_decisions_count += 1

        # Determine verdict string
        if not has_outcome:
            verdict = "Pending Evaluation"
        elif cost_target_met and time_target_met:
            verdict = "Optimal - Under Budget & On Time"
        elif cost_target_met and not time_target_met:
            verdict = "Cost Savings Achieved (Schedule Delay)"
        elif not cost_target_met and time_target_met:
            verdict = "On Time Delivery (Cost Overrun)"
        else:
            verdict = "Cost Overrun & Delayed"

        evaluations_list.append({
            "decision_id": dec.decision_id,
            "shipment_id": dec.shipment_id,
            "order_id": shipment.order_id if shipment else f"ORD-{dec.shipment_id}",
            "product": shipment.product if shipment else f"Shipment #{dec.shipment_id}",
            "category": shipment.category if shipment else "General Cargo",
            "origin": shipment.origin if shipment else "Origin Unknown",
            "destination": shipment.destination if shipment else "Destination Unknown",
            "selected_option": dec.selected_option,
            "option_name": OPTION_DISPLAY_NAMES.get(dec.selected_option, dec.selected_option),
            "estimated_cost": est_cost,
            "recorded_at": dec.recorded_at,
            "has_outcome": has_outcome,
            "outcome_id": outcome.outcome_id if has_outcome else None,
            "actual_cost": act_cost,
            "cost_variance": cost_diff,
            "cost_variance_pct": cost_diff_pct,
            "is_under_budget": (cost_diff <= 0) if has_outcome else None,
            "scheduled_delivery_days": scheduled_days,
            "actual_delivery_days": act_days,
            "schedule_variance_days": time_diff,
            "is_on_time": (time_diff <= 0) if has_outcome else None,
            "cost_target_met": cost_target_met,
            "time_target_met": time_target_met,
            "evaluation_verdict": verdict,
            "notes": outcome.notes if has_outcome else ""
        })

    # Finalize strategy performance metrics
    for opt_key, stats in strategy_stats.items():
        stats["net_savings"] = round(stats["total_authorized_cost"] - stats["total_actual_cost"], 2)
        evaluated = stats["evaluated_count"]
        stats["success_rate_pct"] = (
            round((stats["on_time_count"] / evaluated * 100), 1)
            if evaluated > 0
            else 0.0
        )

    on_time_rate_pct = (
        round((on_time_count / total_outcomes * 100), 1)
        if total_outcomes > 0
        else 0.0
    )
    overall_success_rate_pct = (
        round((successful_decisions_count / total_outcomes * 100), 1)
        if total_outcomes > 0
        else 0.0
    )

    return {
        "status": "success",
        "total_decisions": total_decisions,
        "total_evaluated_outcomes": total_outcomes,
        "pending_evaluations": pending_count,
        "evaluation_rate_pct": evaluation_rate_pct,
        "total_authorized_cost": round(total_authorized_cost, 2),
        "total_verified_budget": round(total_verified_budget, 2),
        "total_actual_cost": round(total_actual_cost, 2),
        "net_cost_savings": net_cost_savings,
        "savings_variance_pct": savings_variance_pct,
        "is_positive_savings": net_cost_savings >= 0,
        "on_time_count": on_time_count,
        "on_time_rate_pct": on_time_rate_pct,
        "successful_decisions_count": successful_decisions_count,
        "overall_success_rate_pct": overall_success_rate_pct,
        "total_days_saved": total_days_saved,
        "total_days_delayed": total_days_delayed,
        "strategy_performance": list(strategy_stats.values()),
        "evaluations": evaluations_list
    }


def compute_decision_roi_analytics(db: Session) -> dict:
    """
    Day 2 Decision ROI Analytics core engine.
    Calculates cost comparisons, delivery performance, decision success rates,
    and transparent ROI percentage using actual SQLite database records.
    """
    try:
        decisions = db.query(Decision).order_by(Decision.decision_id.desc()).all()
        outcomes = db.query(Outcome).order_by(Outcome.outcome_id.desc()).all()
        shipments = {s.shipment_id: s for s in db.query(Shipment).all()}
    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve analytics data from database"
        )

    outcomes_by_decision = {o.decision_id: o for o in outcomes}

    total_decisions = len(decisions)
    evaluated_decisions_count = 0
    pending_evaluations_count = 0
    successful_decisions_count = 0
    unsuccessful_decisions_count = 0

    total_expected_cost_evaluated = 0.0
    total_actual_cost_evaluated = 0.0
    total_verified_savings = 0.0
    total_additional_costs = 0.0

    on_time_count = 0
    delayed_count = 0
    total_delivery_diff_days = 0

    monthly_stats = {}
    action_stats = {
        opt_key: {
            "action_key": opt_key,
            "action_name": opt_name,
            "decisions_count": 0,
            "evaluated_count": 0,
            "successful_count": 0,
            "unsuccessful_count": 0,
            "pending_count": 0,
            "success_rate": 0.0,
            "total_expected_cost": 0.0,
            "total_actual_cost": 0.0,
            "cost_difference": 0.0,
            "verified_savings": 0.0,
            "net_benefit": 0.0,
            "on_time_count": 0,
            "delayed_count": 0
        }
        for opt_key, opt_name in OPTION_DISPLAY_NAMES.items()
    }

    shipping_mode_stats = {}
    decisions_detail_list = []

    for dec in decisions:
        shipment = shipments.get(dec.shipment_id)
        outcome = outcomes_by_decision.get(dec.decision_id)

        has_outcome = outcome is not None
        opt_key = dec.selected_option
        opt_name = OPTION_DISPLAY_NAMES.get(opt_key, opt_key)

        shipping_mode = shipment.shipping_mode if shipment and shipment.shipping_mode else "Standard Class"
        if shipping_mode not in shipping_mode_stats:
            shipping_mode_stats[shipping_mode] = {
                "shipping_mode": shipping_mode,
                "decisions_count": 0,
                "evaluated_count": 0,
                "successful_count": 0,
                "unsuccessful_count": 0,
                "pending_count": 0,
                "success_rate": 0.0,
                "total_expected_cost": 0.0,
                "total_actual_cost": 0.0,
                "cost_difference": 0.0,
                "verified_savings": 0.0,
                "net_benefit": 0.0,
                "on_time_count": 0,
                "delayed_count": 0
            }

        # Track decision counts in breakdowns
        if opt_key in action_stats:
            action_stats[opt_key]["decisions_count"] += 1
            action_stats[opt_key]["total_expected_cost"] += float(dec.estimated_cost or 0)
        shipping_mode_stats[shipping_mode]["decisions_count"] += 1
        shipping_mode_stats[shipping_mode]["total_expected_cost"] += float(dec.estimated_cost or 0)

        # Monthly tracking key
        rec_month = dec.recorded_at[:7] if dec.recorded_at and len(dec.recorded_at) >= 7 else "Recent"
        if rec_month not in monthly_stats:
            monthly_stats[rec_month] = {
                "month": rec_month,
                "expected_cost": 0.0,
                "actual_cost": 0.0,
                "cost_difference": 0.0,
                "verified_savings": 0.0,
                "decisions_count": 0,
                "evaluated_count": 0
            }
        monthly_stats[rec_month]["decisions_count"] += 1

        expected_cost = float(dec.estimated_cost or 0)
        expected_days = int(shipment.expected_delivery_days) if shipment else 14

        actual_cost = float(outcome.actual_cost) if has_outcome else None
        actual_days = int(outcome.actual_delivery_days) if has_outcome else None

        # Formula: Cost Difference = Expected Cost - Actual Cost
        # Positive difference means actual cost was lower than expected.
        cost_diff = round(expected_cost - actual_cost, 2) if has_outcome else None

        # Verified savings: report verified savings only when actual cost < expected cost
        # Additional costs: when actual cost > expected cost
        verified_savings = round(max(0.0, expected_cost - actual_cost), 2) if has_outcome and actual_cost < expected_cost else 0.0
        additional_cost = round(max(0.0, actual_cost - expected_cost), 2) if has_outcome and actual_cost > expected_cost else 0.0

        # Delivery Time Difference = Expected Days - Actual Days
        # Positive = delivered early; 0 = on-time; Negative = delayed.
        delivery_diff = (expected_days - actual_days) if has_outcome else None
        is_on_time = (actual_days <= expected_days) if has_outcome else None
        is_under_budget = (actual_cost <= expected_cost) if has_outcome else None

        if has_outcome:
            evaluated_decisions_count += 1
            total_expected_cost_evaluated += expected_cost
            total_actual_cost_evaluated += actual_cost
            total_verified_savings += verified_savings
            total_additional_costs += additional_cost

            monthly_stats[rec_month]["evaluated_count"] += 1
            monthly_stats[rec_month]["expected_cost"] += expected_cost
            monthly_stats[rec_month]["actual_cost"] += actual_cost
            monthly_stats[rec_month]["cost_difference"] += cost_diff
            monthly_stats[rec_month]["verified_savings"] += verified_savings

            if opt_key in action_stats:
                action_stats[opt_key]["evaluated_count"] += 1
                action_stats[opt_key]["total_actual_cost"] += actual_cost
                action_stats[opt_key]["cost_difference"] += cost_diff
                action_stats[opt_key]["verified_savings"] += verified_savings

            shipping_mode_stats[shipping_mode]["evaluated_count"] += 1
            shipping_mode_stats[shipping_mode]["total_actual_cost"] += actual_cost
            shipping_mode_stats[shipping_mode]["cost_difference"] += cost_diff
            shipping_mode_stats[shipping_mode]["verified_savings"] += verified_savings

            if is_on_time:
                on_time_count += 1
                if opt_key in action_stats:
                    action_stats[opt_key]["on_time_count"] += 1
                shipping_mode_stats[shipping_mode]["on_time_count"] += 1
            else:
                delayed_count += 1
                if opt_key in action_stats:
                    action_stats[opt_key]["delayed_count"] += 1
                shipping_mode_stats[shipping_mode]["delayed_count"] += 1

            total_delivery_diff_days += delivery_diff

            # Success Evaluation Criteria:
            # Successful: on-time delivery OR delivered within/under budget
            # Unsuccessful: cost overrun occurred AND delivered late
            if is_on_time or is_under_budget:
                decision_status = "Successful"
                successful_decisions_count += 1
                if opt_key in action_stats:
                    action_stats[opt_key]["successful_count"] += 1
                shipping_mode_stats[shipping_mode]["successful_count"] += 1
            else:
                decision_status = "Unsuccessful"
                unsuccessful_decisions_count += 1
                if opt_key in action_stats:
                    action_stats[opt_key]["unsuccessful_count"] += 1
                shipping_mode_stats[shipping_mode]["unsuccessful_count"] += 1
        else:
            pending_evaluations_count += 1
            decision_status = "Pending"
            if opt_key in action_stats:
                action_stats[opt_key]["pending_count"] += 1
            shipping_mode_stats[shipping_mode]["pending_count"] += 1

        decisions_detail_list.append({
            "decision_id": dec.decision_id,
            "shipment_id": dec.shipment_id,
            "order_id": shipment.order_id if shipment else f"ORD-{dec.shipment_id}",
            "product": shipment.product if shipment else f"Shipment #{dec.shipment_id}",
            "category": shipment.category if shipment else "General Cargo",
            "shipping_mode": shipping_mode,
            "customer_segment": shipment.customer_segment if shipment else "Standard",
            "origin": shipment.origin if shipment else "Origin Unknown",
            "destination": shipment.destination if shipment else "Destination Unknown",
            "selected_action": dec.selected_option,
            "action_name": opt_name,
            "recorded_at": dec.recorded_at,
            "recorded_month": rec_month,
            "expected_cost": expected_cost,
            "has_outcome": has_outcome,
            "outcome_id": outcome.outcome_id if has_outcome else None,
            "actual_cost": actual_cost,
            "cost_difference": cost_diff,
            "verified_savings": verified_savings,
            "additional_cost": additional_cost,
            "expected_delivery_days": expected_days,
            "actual_delivery_days": actual_days,
            "delivery_time_difference": delivery_diff,
            "is_on_time": is_on_time,
            "is_under_budget": is_under_budget,
            "evaluation_status": decision_status,
            "notes": outcome.notes if has_outcome else ""
        })

    # Finalize KPI Calculations
    decision_success_rate = (
        round((successful_decisions_count / evaluated_decisions_count * 100), 1)
        if evaluated_decisions_count > 0
        else 0.0
    )

    net_benefit = round(total_verified_savings - total_additional_costs, 2)
    average_cost_difference = (
        round(
            sum(d["cost_difference"] for d in decisions_detail_list if d["has_outcome"])
            / evaluated_decisions_count,
            2
        )
        if evaluated_decisions_count > 0
        else 0.0
    )

    average_delivery_difference = (
        round(
            total_delivery_diff_days / evaluated_decisions_count,
            1
        )
        if evaluated_decisions_count > 0
        else 0.0
    )

    # ROI Calculation:
    # ROI (%) = (Verified Net Benefit / Investment Cost) * 100
    # Investment cost represents the authorized mitigation expenditure across evaluated decisions
    investment_cost = round(total_expected_cost_evaluated, 2)
    if investment_cost > 0 and evaluated_decisions_count > 0:
        roi_percentage = round((net_benefit / investment_cost) * 100, 2)
        is_roi_calculable = True
    else:
        roi_percentage = None
        is_roi_calculable = False

    # Finalize action breakdowns
    for stat in action_stats.values():
        cnt = stat["evaluated_count"]
        stat["success_rate"] = round((stat["successful_count"] / cnt * 100), 1) if cnt > 0 else 0.0
        stat["total_expected_cost"] = round(stat["total_expected_cost"], 2)
        stat["total_actual_cost"] = round(stat["total_actual_cost"], 2)
        stat["cost_difference"] = round(stat["cost_difference"], 2)
        stat["verified_savings"] = round(stat["verified_savings"], 2)
        stat["net_benefit"] = round(stat["verified_savings"] - max(0.0, stat["total_actual_cost"] - stat["total_expected_cost"]), 2)

    # Finalize shipping mode breakdowns
    for stat in shipping_mode_stats.values():
        cnt = stat["evaluated_count"]
        stat["success_rate"] = round((stat["successful_count"] / cnt * 100), 1) if cnt > 0 else 0.0
        stat["total_expected_cost"] = round(stat["total_expected_cost"], 2)
        stat["total_actual_cost"] = round(stat["total_actual_cost"], 2)
        stat["cost_difference"] = round(stat["cost_difference"], 2)
        stat["verified_savings"] = round(stat["verified_savings"], 2)
        stat["net_benefit"] = round(stat["verified_savings"] - max(0.0, stat["total_actual_cost"] - stat["total_expected_cost"]), 2)

    # Format monthly trends list
    monthly_trends = [
        {
            "month": m["month"],
            "expected_cost": round(m["expected_cost"], 2),
            "actual_cost": round(m["actual_cost"], 2),
            "cost_difference": round(m["cost_difference"], 2),
            "verified_savings": round(m["verified_savings"], 2),
            "decisions_count": m["decisions_count"],
            "evaluated_count": m["evaluated_count"]
        }
        for m in sorted(monthly_stats.values(), key=lambda x: x["month"])
    ]

    return {
        "status": "success",
        "kpis": {
            "total_decisions": total_decisions,
            "evaluated_decisions": evaluated_decisions_count,
            "pending_evaluations": pending_evaluations_count,
            "successful_decisions": successful_decisions_count,
            "unsuccessful_decisions": unsuccessful_decisions_count,
            "decision_success_rate": decision_success_rate,
            "total_verified_savings": round(total_verified_savings, 2),
            "total_additional_costs": round(total_additional_costs, 2),
            "net_benefit": net_benefit,
            "investment_cost": investment_cost,
            "roi_percentage": roi_percentage,
            "is_roi_calculable": is_roi_calculable,
            "average_cost_difference": average_cost_difference,
            "on_time_delivery_count": on_time_count,
            "delayed_delivery_count": delayed_count,
            "on_time_rate": round((on_time_count / evaluated_decisions_count * 100), 1) if evaluated_decisions_count > 0 else 0.0,
            "average_delivery_difference": average_delivery_difference
        },
        "roi_methodology": {
            "formula": "ROI (%) = (Verified Net Benefit / Investment Cost) * 100",
            "net_benefit_formula": "Verified Net Benefit = Total Verified Cost Savings - Additional Overrun Costs",
            "cost_difference_formula": "Cost Difference = Expected Shipping Cost - Actual Shipping Cost",
            "explanation": "Investment Cost is the authorized expenditure for evaluated decisions. Verified Cost Savings are recognized when actual fulfillment cost is lower than expected. If investment cost is zero or unavailable, ROI is reported as Unavailable rather than fabricated.",
            "success_criteria": "A decision is classified as Successful if on-time delivery was achieved (Actual Transit Days <= Scheduled Days) OR delivered within authorized budget (Actual Cost <= Expected Cost). Both delayed and over-budget decisions are classified as Unsuccessful. Pending decisions await post-delivery verification."
        },
        "monthly_cost_trends": monthly_trends,
        "performance_by_action": list(action_stats.values()),
        "performance_by_shipping_mode": list(shipping_mode_stats.values()),
        "decisions": decisions_detail_list
    }


@app.get("/analytics/decision-roi")
def get_decision_roi_analytics(db: Session = Depends(get_db)):
    """Comprehensive Decision ROI Analytics Dashboard Endpoint."""
    return compute_decision_roi_analytics(db)


@app.get("/analytics/cost-comparison")
def get_cost_comparison_analytics(db: Session = Depends(get_db)):
    """Cost comparison analytics: expected vs actual costs, savings, and monthly trends."""
    data = compute_decision_roi_analytics(db)
    return {
        "status": "success",
        "total_expected_cost": data["kpis"]["investment_cost"],
        "total_actual_cost": round(sum(d["actual_cost"] for d in data["decisions"] if d["has_outcome"]), 2),
        "total_cost_difference": round(sum(d["cost_difference"] for d in data["decisions"] if d["has_outcome"]), 2),
        "total_verified_savings": data["kpis"]["total_verified_savings"],
        "average_cost_difference": data["kpis"]["average_cost_difference"],
        "monthly_comparison": data["monthly_cost_trends"],
        "action_cost_comparison": data["performance_by_action"],
        "shipment_cost_comparison": [
            {
                "decision_id": d["decision_id"],
                "shipment_id": d["shipment_id"],
                "order_id": d["order_id"],
                "product": d["product"],
                "action": d["action_name"],
                "expected_cost": d["expected_cost"],
                "actual_cost": d["actual_cost"],
                "cost_difference": d["cost_difference"],
                "verified_savings": d["verified_savings"],
                "status": d["evaluation_status"]
            }
            for d in data["decisions"]
        ]
    }


@app.get("/analytics/delivery-performance")
def get_delivery_performance_analytics(db: Session = Depends(get_db)):
    """Delivery performance analytics: expected vs actual delivery times and schedule adherence."""
    data = compute_decision_roi_analytics(db)
    return {
        "status": "success",
        "total_evaluated": data["kpis"]["evaluated_decisions"],
        "on_time_count": data["kpis"]["on_time_delivery_count"],
        "delayed_count": data["kpis"]["delayed_delivery_count"],
        "on_time_rate": data["kpis"]["on_time_rate"],
        "average_delivery_difference": data["kpis"]["average_delivery_difference"],
        "performance_by_action": data["performance_by_action"],
        "performance_by_shipping_mode": data["performance_by_shipping_mode"],
        "delivery_records": [
            {
                "decision_id": d["decision_id"],
                "shipment_id": d["shipment_id"],
                "order_id": d["order_id"],
                "shipping_mode": d["shipping_mode"],
                "expected_days": d["expected_delivery_days"],
                "actual_days": d["actual_delivery_days"],
                "delivery_difference": d["delivery_time_difference"],
                "is_on_time": d["is_on_time"],
                "status": d["evaluation_status"]
            }
            for d in data["decisions"]
        ]
    }


@app.get("/analytics/decision-performance")
def get_decision_performance_analytics(db: Session = Depends(get_db)):
    """Decision success analysis: successful vs unsuccessful decisions and method breakdowns."""
    data = compute_decision_roi_analytics(db)
    return {
        "status": "success",
        "total_decisions": data["kpis"]["total_decisions"],
        "evaluated_decisions": data["kpis"]["evaluated_decisions"],
        "successful_decisions": data["kpis"]["successful_decisions"],
        "unsuccessful_decisions": data["kpis"]["unsuccessful_decisions"],
        "pending_evaluations": data["kpis"]["pending_evaluations"],
        "decision_success_rate": data["kpis"]["decision_success_rate"],
        "success_criteria": data["roi_methodology"]["success_criteria"],
        "performance_by_action": data["performance_by_action"],
        "performance_by_shipping_mode": data["performance_by_shipping_mode"]
    }


def compute_advanced_shipment_analytics(db: Session) -> dict:
    """
    Day 3 Advanced Shipment & Supplier Analytics core engine.
    Computes shipment status distributions, supplier performance metrics,
    cost distribution trends, and shipping method comparisons from actual database records.
    """
    try:
        shipments = db.query(Shipment).order_by(Shipment.shipment_id).all()
        decisions = db.query(Decision).all()
        outcomes = db.query(Outcome).all()
    except SQLAlchemyError:
        raise HTTPException(
            status_code=500,
            detail="Failed to retrieve advanced shipment analytics data"
        )

    outcomes_by_decision = {o.decision_id: o for o in outcomes}
    decisions_by_shipment = {d.shipment_id: d for d in decisions}

    total_shipments = len(shipments)

    # 1. Delivery Status Classifications
    delivered_statuses = {"advance shipping", "shipping on time", "delivered"}
    delivered_count = 0
    delayed_count = 0
    cancelled_count = 0
    advance_count = 0
    on_time_shipping_count = 0

    status_counts = {}
    risk_counts = {"Low": 0, "Medium": 0, "High": 0}

    total_scheduled_days = 0
    total_actual_days_completed = 0
    completed_shipments_count = 0

    cost_brackets = {
        "< $50": {"bracket": "< $50", "count": 0, "total_value": 0.0},
        "$50 - $100": {"bracket": "$50 - $100", "count": 0, "total_value": 0.0},
        "$100 - $200": {"bracket": "$100 - $200", "count": 0, "total_value": 0.0},
        "$200 - $300": {"bracket": "$200 - $300", "count": 0, "total_value": 0.0},
        "$300+": {"bracket": "$300+", "count": 0, "total_value": 0.0}
    }

    suppliers_map = {}
    shipping_modes_map = {}
    origins_set = set()
    destinations_set = set()

    scheduled_vs_actual_list = []

    for item in shipments:
        stat_norm = (item.delivery_status or "Unknown").strip()
        stat_lower = stat_norm.lower()

        status_counts[stat_norm] = status_counts.get(stat_norm, 0) + 1

        is_cancelled = "cancel" in stat_lower
        is_delivered = stat_lower in delivered_statuses
        is_delayed = ("late" in stat_lower) or (int(item.days_in_transit) > int(item.expected_delivery_days))

        if is_cancelled:
            cancelled_count += 1
        else:
            completed_shipments_count += 1
            total_scheduled_days += int(item.expected_delivery_days)
            total_actual_days_completed += int(item.days_in_transit)

            if is_delivered:
                delivered_count += 1
                if "advance" in stat_lower:
                    advance_count += 1
                elif "on time" in stat_lower:
                    on_time_shipping_count += 1
            if is_delayed:
                delayed_count += 1

        # Delay risk tracking
        risk = item.delay_risk or "Low"
        if risk in risk_counts:
            risk_counts[risk] += 1
        else:
            risk_counts["Low"] += 1

        # Estimated shipping cost (15% of sales or minimum baseline $25)
        item_sales = float(item.sales or 0.0)
        item_shipping_cost = round(max(25.0, item_sales * 0.15), 2)

        # Cost bracket categorization
        if item_sales < 50:
            b_key = "< $50"
        elif item_sales < 100:
            b_key = "$50 - $100"
        elif item_sales < 200:
            b_key = "$100 - $200"
        elif item_sales < 300:
            b_key = "$200 - $300"
        else:
            b_key = "$300+"

        cost_brackets[b_key]["count"] += 1
        cost_brackets[b_key]["total_value"] += item_sales

        # Supplier tracking
        supp_name = (item.supplier or "Standard Supplier").strip()
        if supp_name not in suppliers_map:
            suppliers_map[supp_name] = {
                "supplier": supp_name,
                "total_shipments": 0,
                "delivered_shipments": 0,
                "delayed_shipments": 0,
                "cancelled_shipments": 0,
                "completed_shipments": 0,
                "total_shipping_cost": 0.0,
                "total_sales": 0.0,
                "total_transit_days": 0,
                "total_scheduled_days": 0
            }

        s_entry = suppliers_map[supp_name]
        s_entry["total_shipments"] += 1
        s_entry["total_shipping_cost"] += item_shipping_cost
        s_entry["total_sales"] += item_sales
        s_entry["total_scheduled_days"] += int(item.expected_delivery_days)

        if is_cancelled:
            s_entry["cancelled_shipments"] += 1
        else:
            s_entry["completed_shipments"] += 1
            s_entry["total_transit_days"] += int(item.days_in_transit)
            if is_delivered:
                s_entry["delivered_shipments"] += 1
            if is_delayed:
                s_entry["delayed_shipments"] += 1

        # Shipping mode tracking
        mode_name = (item.shipping_mode or "Standard Class").strip()
        if mode_name not in shipping_modes_map:
            shipping_modes_map[mode_name] = {
                "shipping_mode": mode_name,
                "total_shipments": 0,
                "delivered_count": 0,
                "delayed_count": 0,
                "cancelled_count": 0,
                "completed_count": 0,
                "total_shipping_cost": 0.0,
                "total_sales": 0.0,
                "total_transit_days": 0,
                "total_scheduled_days": 0
            }

        m_entry = shipping_modes_map[mode_name]
        m_entry["total_shipments"] += 1
        m_entry["total_shipping_cost"] += item_shipping_cost
        m_entry["total_sales"] += item_sales
        m_entry["total_scheduled_days"] += int(item.expected_delivery_days)

        if is_cancelled:
            m_entry["cancelled_count"] += 1
        else:
            m_entry["completed_count"] += 1
            m_entry["total_transit_days"] += int(item.days_in_transit)
            if is_delivered:
                m_entry["delivered_count"] += 1
            if is_delayed:
                m_entry["delayed_count"] += 1

        if item.origin:
            origins_set.add(item.origin)
        if item.destination:
            destinations_set.add(item.destination)

        # Scheduled vs actual record
        matched_dec = decisions_by_shipment.get(item.shipment_id)
        matched_out = outcomes_by_decision.get(matched_dec.decision_id) if matched_dec else None

        scheduled_vs_actual_list.append({
            "shipment_id": item.shipment_id,
            "order_id": item.order_id,
            "product": item.product,
            "category": item.category,
            "supplier": supp_name,
            "shipping_mode": mode_name,
            "delivery_status": item.delivery_status,
            "delay_risk": item.delay_risk,
            "scheduled_days": int(item.expected_delivery_days),
            "actual_days": int(item.days_in_transit),
            "days_difference": int(item.expected_delivery_days) - int(item.days_in_transit),
            "sales": item_sales,
            "estimated_shipping_cost": item_shipping_cost,
            "has_mitigation_decision": matched_dec is not None,
            "decision_id": matched_dec.decision_id if matched_dec else None,
            "decision_action": matched_dec.selected_option if matched_dec else None,
            "has_verified_outcome": matched_out is not None,
            "outcome_cost": float(matched_out.actual_cost) if matched_out else None,
            "outcome_days": int(matched_out.actual_delivery_days) if matched_out else None
        })

    # Rule 7: Clearly define on-time delivery rate denominator
    # Completed shipments = delivered + delayed (excluding cancelled shipments)
    on_time_rate = (
        round((delivered_count / completed_shipments_count * 100), 1)
        if completed_shipments_count > 0
        else 0.0
    )

    average_delivery_time = (
        round(total_actual_days_completed / completed_shipments_count, 1)
        if completed_shipments_count > 0
        else 0.0
    )

    average_scheduled_days = (
        round(total_scheduled_days / completed_shipments_count, 1)
        if completed_shipments_count > 0
        else 0.0
    )

    # Status distribution list
    status_distribution = [
        {
            "status": status,
            "count": count,
            "percentage": round((count / total_shipments * 100), 1) if total_shipments > 0 else 0.0
        }
        for status, count in status_counts.items()
    ]

    # Risk distribution list
    risk_distribution = [
        {
            "risk": risk_label,
            "count": risk_counts[risk_label],
            "percentage": round((risk_counts[risk_label] / total_shipments * 100), 1) if total_shipments > 0 else 0.0
        }
        for risk_label in ["Low", "Medium", "High"]
    ]

    # Supplier performance analysis with Rule 7 accuracy protections
    supplier_list = []
    for s_name, s_data in suppliers_map.items():
        comp = s_data["completed_shipments"]
        tot = s_data["total_shipments"]
        deliv = s_data["delivered_shipments"]
        s_on_time = round((deliv / comp * 100), 1) if comp > 0 else 0.0
        avg_cost = round(s_data["total_shipping_cost"] / tot, 2) if tot > 0 else 0.0
        avg_duration = round(s_data["total_transit_days"] / comp, 1) if comp > 0 else 0.0
        avg_sched = round(s_data["total_scheduled_days"] / tot, 1) if tot > 0 else 0.0
        avg_sales = round(s_data["total_sales"] / tot, 2) if tot > 0 else 0.0

        # Avoid misleading supplier rankings when sample size is small (< 3 shipments)
        is_low_sample = tot < 3
        if is_low_sample:
            rating = "Low Sample Size"
        elif s_on_time >= 80.0:
            rating = "High Reliability"
        elif s_on_time >= 60.0:
            rating = "Moderate Reliability"
        else:
            rating = "Attention Required"

        supplier_list.append({
            "supplier": s_name,
            "total_shipments": tot,
            "delivered_shipments": deliv,
            "delayed_shipments": s_data["delayed_shipments"],
            "cancelled_shipments": s_data["cancelled_shipments"],
            "completed_shipments": comp,
            "on_time_rate": s_on_time,
            "average_shipping_cost": avg_cost,
            "average_delivery_duration": avg_duration,
            "average_scheduled_days": avg_sched,
            "average_order_value": avg_sales,
            "total_sales": round(s_data["total_sales"], 2),
            "is_low_sample_size": is_low_sample,
            "reliability_rating": rating
        })

    # Sort suppliers: volume first, then on-time rate
    supplier_list.sort(key=lambda x: (x["total_shipments"], x["on_time_rate"]), reverse=True)

    # Shipping methods comparison list
    shipping_methods_list = []
    for m_name, m_data in shipping_modes_map.items():
        comp = m_data["completed_count"]
        tot = m_data["total_shipments"]
        deliv = m_data["delivered_count"]
        m_on_time = round((deliv / comp * 100), 1) if comp > 0 else 0.0
        avg_cost = round(m_data["total_shipping_cost"] / tot, 2) if tot > 0 else 0.0
        avg_transit = round(m_data["total_transit_days"] / comp, 1) if comp > 0 else 0.0
        avg_sched = round(m_data["total_scheduled_days"] / tot, 1) if tot > 0 else 0.0

        shipping_methods_list.append({
            "shipping_mode": m_name,
            "total_shipments": tot,
            "delivered_count": deliv,
            "delayed_count": m_data["delayed_count"],
            "cancelled_count": m_data["cancelled_count"],
            "on_time_rate": m_on_time,
            "average_shipping_cost": avg_cost,
            "average_transit_days": avg_transit,
            "average_scheduled_days": avg_sched,
            "total_sales": round(m_data["total_sales"], 2)
        })

    shipping_methods_list.sort(key=lambda x: x["total_shipments"], reverse=True)

    # Cost distribution list
    cost_distribution = [
        {
            "bracket": b["bracket"],
            "count": b["count"],
            "total_value": round(b["total_value"], 2),
            "percentage": round((b["count"] / total_shipments * 100), 1) if total_shipments > 0 else 0.0
        }
        for b in cost_brackets.values()
    ]

    # Logistics Performance Summary
    total_sales_value = round(sum(float(s.sales or 0.0) for s in shipments), 2)
    total_estimated_freight = round(sum(max(25.0, float(s.sales or 0.0) * 0.15) for s in shipments), 2)
    avg_cost_per_day = (
        round(total_estimated_freight / total_actual_days_completed, 2)
        if total_actual_days_completed > 0
        else 0.0
    )

    # Monthly Trends (extracted safely from decisions recorded dates or verified timelines)
    monthly_trends_map = {}
    for d in decisions:
        rec_m = d.recorded_at[:7] if d.recorded_at and len(d.recorded_at) >= 7 else None
        if rec_m:
            if rec_m not in monthly_trends_map:
                monthly_trends_map[rec_m] = {"month": rec_m, "decisions_count": 0, "volume": 0}
            monthly_trends_map[rec_m]["decisions_count"] += 1
            monthly_trends_map[rec_m]["volume"] += 1

    monthly_trends = sorted(monthly_trends_map.values(), key=lambda x: x["month"])

    return {
        "status": "success",
        "shipment_performance": {
            "total_shipments": total_shipments,
            "delivered_shipments": delivered_count,
            "delayed_shipments": delayed_count,
            "cancelled_shipments": cancelled_count,
            "completed_shipments": completed_shipments_count,
            "on_time_delivery_rate": on_time_rate,
            "average_delivery_time": average_delivery_time,
            "average_scheduled_days": average_scheduled_days,
            "scheduled_vs_actual_difference": round(average_scheduled_days - average_delivery_time, 1),
            "status_distribution": status_distribution,
            "delay_risk_distribution": risk_distribution,
            "scheduled_vs_actual_samples": scheduled_vs_actual_list[:12],
            "monthly_trends": monthly_trends
        },
        "supplier_performance": {
            "total_suppliers": len(suppliers_map),
            "suppliers": supplier_list,
            "accuracy_notice": "Suppliers with fewer than 3 shipments are marked with a 'Low Sample Size' tag to avoid misleading performance rankings."
        },
        "cost_and_logistics_analytics": {
            "total_logistics_value": total_sales_value,
            "total_estimated_freight": total_estimated_freight,
            "average_cost_per_transit_day": avg_cost_per_day,
            "distinct_origins_count": len(origins_set),
            "distinct_destinations_count": len(destinations_set),
            "transit_efficiency_score": on_time_rate,
            "shipping_methods": shipping_methods_list,
            "cost_distribution": cost_distribution
        },
        "shipments_ledger": scheduled_vs_actual_list
    }


@app.get("/analytics/shipment-performance")
def get_shipment_performance_analytics(db: Session = Depends(get_db)):
    """Advanced shipment performance metrics: status distribution, on-time rates, and scheduled vs actual days."""
    data = compute_advanced_shipment_analytics(db)
    return {
        "status": "success",
        **data["shipment_performance"],
        "shipments_ledger": data["shipments_ledger"]
    }


@app.get("/analytics/supplier-performance")
def get_supplier_performance_analytics(db: Session = Depends(get_db)):
    """Supplier performance analytics: on-time rates, average delivery durations, and reliability comparisons."""
    data = compute_advanced_shipment_analytics(db)
    return {
        "status": "success",
        **data["supplier_performance"]
    }


@app.get("/analytics/shipping-cost-trends")
def get_shipping_cost_trends_analytics(db: Session = Depends(get_db)):
    """Shipping cost trends, value bracket distributions, and logistics spend summaries."""
    data = compute_advanced_shipment_analytics(db)
    return {
        "status": "success",
        "total_logistics_value": data["cost_and_logistics_analytics"]["total_logistics_value"],
        "total_estimated_freight": data["cost_and_logistics_analytics"]["total_estimated_freight"],
        "cost_distribution": data["cost_and_logistics_analytics"]["cost_distribution"],
        "average_cost_per_transit_day": data["cost_and_logistics_analytics"]["average_cost_per_transit_day"]
    }


@app.get("/analytics/shipping-method-comparison")
def get_shipping_method_comparison_analytics(db: Session = Depends(get_db)):
    """Comparative analysis across shipping methods: Standard Class vs Second Class vs First Class."""
    data = compute_advanced_shipment_analytics(db)
    return {
        "status": "success",
        "shipping_methods": data["cost_and_logistics_analytics"]["shipping_methods"],
        "transit_efficiency_score": data["cost_and_logistics_analytics"]["transit_efficiency_score"]
    }


@app.get("/analytics/advanced-dashboard")
def get_advanced_dashboard_analytics(db: Session = Depends(get_db)):
    """Consolidated Day 3 Advanced Shipment & Supplier Analytics Dashboard Payload."""
    return compute_advanced_shipment_analytics(db)



