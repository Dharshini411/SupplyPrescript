import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine, inspect
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, engine as app_engine
from main import (
    DecisionRequest,
    OutcomeRequest,
    ShipmentPredictionRequest,
    app,
    get_decisions,
    get_outcomes,
    get_shipments,
    health_check,
    home,
    predict_delay,
    record_outcome,
    save_decision,
)
from seed import seed_shipments_if_empty


@pytest.fixture()
def test_db():
    """Provide an isolated in-memory SQLite session seeded with DataCo records."""
    test_engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=test_engine,
    )
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    seed_shipments_if_empty(db)
    try:
        yield db
    finally:
        db.close()
        test_engine.dispose()


def test_database_tables_initialized():
    tables = inspect(app_engine).get_table_names()
    assert "shipments" in tables
    assert "decisions" in tables
    assert "outcomes" in tables


def test_cors_middleware_registered():
    cors_entries = [m for m in app.user_middleware if m.cls.__name__ == "CORSMiddleware"]
    assert len(cors_entries) == 1
    origins = cors_entries[0].kwargs.get("allow_origins", [])
    assert "http://localhost:5173" in origins
    assert "http://127.0.0.1:5173" in origins


def test_home():
    assert home() == {"message": "SupplyPrescript backend is running!"}


def test_health_check(test_db):
    assert health_check(db=test_db) == {"status": "healthy", "database": "connected"}


def test_seed_shipments_is_idempotent(test_db):
    res = get_shipments(db=test_db)
    assert res["total"] == 25
    # Calling seeder again should insert 0 duplicates
    inserted_second = seed_shipments_if_empty(test_db)
    assert inserted_second == 0
    assert get_shipments(db=test_db)["total"] == 25


def test_get_shipments_fields_consistent(test_db):
    res = get_shipments(db=test_db)
    assert res["total"] == len(res["shipments"]) == 25

    required_keys = {
        "shipment_id",
        "order_id",
        "product",
        "category",
        "supplier",
        "origin",
        "destination",
        "shipping_mode",
        "expected_delivery_days",
        "days_in_transit",
        "scheduled_shipping_days",
        "actual_shipping_days",
        "sales",
        "profit",
        "status",
        "delivery_status",
        "late_delivery_risk",
        "delay_risk",
        "customer_segment",
    }

    risks_seen = set()
    for s in res["shipments"]:
        assert required_keys.issubset(s.keys())
        assert isinstance(s["shipment_id"], int)
        assert s["expected_delivery_days"] > 0
        assert s["days_in_transit"] >= 0
        assert s["delay_risk"] in {"Low", "Medium", "High"}
        risks_seen.add(s["delay_risk"])

    assert risks_seen == {"Low", "Medium", "High"}


@pytest.mark.parametrize(
    "expected,elapsed,expected_risk",
    [
        (14, 2, "Low"),
        (14, 11, "Medium"),
        (14, 14, "High"),
        (14, 16, "High"),
    ],
)
def test_predict_delay_levels(expected, elapsed, expected_risk):
    res = predict_delay(
        ShipmentPredictionRequest(
            expected_delivery_days=expected,
            days_in_transit=elapsed,
        )
    )
    assert res["delay_risk"] == expected_risk
    assert res["expected_delivery_days"] == expected
    assert res["days_in_transit"] == elapsed
    assert isinstance(res["message"], str) and len(res["message"]) > 0


def test_predict_delay_invalid_days():
    with pytest.raises(HTTPException) as exc:
        predict_delay(ShipmentPredictionRequest(expected_delivery_days=0, days_in_transit=2))
    assert exc.value.status_code == 400

    with pytest.raises(HTTPException) as exc_neg:
        predict_delay(ShipmentPredictionRequest(expected_delivery_days=14, days_in_transit=-1))
    assert exc_neg.value.status_code == 400


def test_decisions_and_outcomes_for_sqlite_shipments(test_db):
    all_shipments = get_shipments(db=test_db)["shipments"]
    valid_shipment_id = all_shipments[0]["shipment_id"]
    another_shipment_id = all_shipments[-1]["shipment_id"]

    # Unknown shipment should still return 404
    with pytest.raises(HTTPException) as exc_missing:
        save_decision(
            DecisionRequest(
                shipment_id=999999,
                selected_option="air_freight",
                estimated_cost=3000,
            ),
            db=test_db,
        )
    assert exc_missing.value.status_code == 404

    # Negative cost should return 400
    with pytest.raises(HTTPException) as exc_cost:
        save_decision(
            DecisionRequest(
                shipment_id=valid_shipment_id,
                selected_option="air_freight",
                estimated_cost=-100,
            ),
            db=test_db,
        )
    assert exc_cost.value.status_code == 400

    # Valid save decision on real dashboard shipment IDs
    saved_first = save_decision(
        DecisionRequest(
            shipment_id=valid_shipment_id,
            selected_option="secondary_supplier",
            estimated_cost=1750,
        ),
        db=test_db,
    )
    dec_id = saved_first["decision"]["decision_id"]
    assert saved_first["decision"]["shipment_id"] == valid_shipment_id

    saved_second = save_decision(
        DecisionRequest(
            shipment_id=another_shipment_id,
            selected_option="delay_launch",
            estimated_cost=250,
        ),
        db=test_db,
    )
    assert saved_second["decision"]["shipment_id"] == another_shipment_id

    all_decisions = get_decisions(db=test_db)
    assert all_decisions["total"] == 2

    # Unknown decision outcome should return 404
    with pytest.raises(HTTPException) as exc_dec_404:
        record_outcome(
            OutcomeRequest(
                decision_id=999999,
                actual_cost=1500,
                actual_delivery_days=10,
            ),
            db=test_db,
        )
    assert exc_dec_404.value.status_code == 404

    # Negative outcome values should return 400
    with pytest.raises(HTTPException) as exc_out_neg:
        record_outcome(
            OutcomeRequest(
                decision_id=dec_id,
                actual_cost=-50,
                actual_delivery_days=10,
            ),
            db=test_db,
        )
    assert exc_out_neg.value.status_code == 400

    # Valid outcome record
    rec_out = record_outcome(
        OutcomeRequest(
            decision_id=dec_id,
            actual_cost=1650,
            actual_delivery_days=11,
            notes="Delivered ahead of revised SLA",
        ),
        db=test_db,
    )
    assert rec_out["outcome"]["decision_id"] == dec_id
    assert rec_out["outcome"]["actual_cost"] == 1650

    all_outcomes = get_outcomes(db=test_db)
    assert all_outcomes["total"] == 1
    assert all_outcomes["outcomes"][0]["notes"] == "Delivered ahead of revised SLA"
