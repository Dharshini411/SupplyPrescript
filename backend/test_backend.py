import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base, SessionLocal, engine as app_engine
from models import Decision, Outcome, Shipment
from main import (
    DecisionRequest,
    OutcomeRequest,
    RecommendationRequest,
    ShipmentPredictionRequest,
    app,
    get_decisions,
    get_outcomes,
    get_outcome_evaluation,
    get_decision_roi_analytics,
    get_cost_comparison_analytics,
    get_delivery_performance_analytics,
    get_decision_performance_analytics,
    get_shipment_performance_analytics,
    get_supplier_performance_analytics,
    get_shipping_cost_trends_analytics,
    get_shipping_method_comparison_analytics,
    get_advanced_dashboard_analytics,
    get_recommendations,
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
        "order_value",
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


def test_predict_delay_with_full_context():
    res = predict_delay(
        ShipmentPredictionRequest(
            expected_delivery_days=4,
            days_in_transit=2,
            shipping_mode="Standard Class",
            sales=80.0,
            customer_segment="Consumer",
        )
    )
    assert res["delay_risk"] in {"Low", "Medium", "High"}
    assert "delay_probability" in res
    assert "ml_probability" in res
    assert 0.0 <= res["delay_probability"] <= 100.0
    assert res["model_name"] == "RandomForestClassifier"
    assert isinstance(res["message"], str) and len(res["message"]) > 0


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


def test_sqlite_foreign_keys_enabled():
    with app_engine.connect() as conn:
        fk_status = conn.execute(text("PRAGMA foreign_keys")).scalar()
        assert fk_status == 1


def test_nan_and_inf_cost_validation(test_db):
    all_shipments = get_shipments(db=test_db)["shipments"]
    valid_id = all_shipments[0]["shipment_id"]

    with pytest.raises(HTTPException) as exc_nan:
        save_decision(
            DecisionRequest(
                shipment_id=valid_id,
                selected_option="air_freight",
                estimated_cost=float("nan"),
            ),
            db=test_db,
        )
    assert exc_nan.value.status_code == 400

    saved = save_decision(
        DecisionRequest(
            shipment_id=valid_id,
            selected_option="air_freight",
            estimated_cost=1200,
        ),
        db=test_db,
    )
    dec_id = saved["decision"]["decision_id"]

    with pytest.raises(HTTPException) as exc_inf:
        record_outcome(
            OutcomeRequest(
                decision_id=dec_id,
                actual_cost=float("inf"),
                actual_delivery_days=8,
            ),
            db=test_db,
        )
    assert exc_inf.value.status_code == 400


def test_file_backed_sqlite_persistence_across_restart(tmp_path):
    db_file = tmp_path / "persist_test.db"
    db_url = f"sqlite:///{db_file}"

    # Boot 1: initialize schema, seed shipments, write decision & outcome
    engine_1 = create_engine(db_url, connect_args={"check_same_thread": False})
    Session_1 = sessionmaker(autocommit=False, autoflush=False, bind=engine_1)
    Base.metadata.create_all(bind=engine_1)

    with Session_1() as db1:
        inserted = seed_shipments_if_empty(db1)
        assert inserted == 25
        shipments_1 = get_shipments(db=db1)["shipments"]
        target_id = shipments_1[0]["shipment_id"]

        saved = save_decision(
            DecisionRequest(
                shipment_id=target_id,
                selected_option="air_freight",
                estimated_cost=2400,
            ),
            db=db1,
        )
        dec_id = saved["decision"]["decision_id"]
        record_outcome(
            OutcomeRequest(
                decision_id=dec_id,
                actual_cost=2350,
                actual_delivery_days=3,
                notes="Persistence check",
            ),
            db=db1,
        )

    engine_1.dispose()

    # Boot 2: fresh engine & session on the same SQLite file
    engine_2 = create_engine(db_url, connect_args={"check_same_thread": False})
    Session_2 = sessionmaker(autocommit=False, autoflush=False, bind=engine_2)

    with Session_2() as db2:
        assert seed_shipments_if_empty(db2) == 0
        shipments_2 = get_shipments(db=db2)
        assert shipments_2["total"] == 25
        decisions_2 = get_decisions(db=db2)
        assert decisions_2["total"] == 1
        assert decisions_2["decisions"][0]["shipment_id"] == target_id
        outcomes_2 = get_outcomes(db=db2)
        assert outcomes_2["total"] == 1
        assert outcomes_2["outcomes"][0]["notes"] == "Persistence check"

    engine_2.dispose()


def test_all_canonical_decision_options_for_valid_shipment_ids(test_db):
    shipments = get_shipments(db=test_db)["shipments"]
    assert len(shipments) >= 3

    options = [
        ("air_freight", 2500.0),
        ("secondary_supplier", 1400.0),
        ("delay_launch", 350.0),
    ]

    saved_ids = []
    for idx, (option, cost) in enumerate(options):
        s_id = shipments[idx]["shipment_id"]
        res = save_decision(
            DecisionRequest(
                shipment_id=s_id,
                selected_option=option,
                estimated_cost=cost,
            ),
            db=test_db,
        )
        assert res["message"] == "Manager decision saved successfully"
        dec = res["decision"]
        assert dec["shipment_id"] == s_id
        assert dec["selected_option"] == option
        assert dec["estimated_cost"] == cost
        assert isinstance(dec["decision_id"], int)
        assert "T" in dec["recorded_at"]
        saved_ids.append(dec["decision_id"])

    # Verify retrieval via get_decisions
    dec_list = get_decisions(db=test_db)
    assert dec_list["total"] == 3
    retrieved_options = [d["selected_option"] for d in dec_list["decisions"]]
    assert retrieved_options == ["air_freight", "secondary_supplier", "delay_launch"]


def test_invalid_decision_option_rejected():
    with pytest.raises(ValidationError):
        DecisionRequest(
            shipment_id=8221,
            selected_option="unsupported_option",
            estimated_cost=100.0,
        )


def test_live_sqlite_database_persistence_and_no_duplicates():
    with SessionLocal() as db:
        shipments_res = get_shipments(db=db)
        assert shipments_res["total"] == 25
        assert len(shipments_res["shipments"]) == 25

        # Seeder must be strictly idempotent on existing database
        inserted = seed_shipments_if_empty(db)
        assert inserted == 0

        # Confirm count remains exactly 25
        assert get_shipments(db=db)["total"] == 25


def test_get_shipments_matches_actual_database_entities(test_db):
    db_records = test_db.query(Shipment).order_by(Shipment.shipment_id).all()
    assert len(db_records) == 25

    api_response = get_shipments(db=test_db)
    assert api_response["total"] == 25
    api_items = api_response["shipments"]
    assert len(api_items) == 25

    for db_row, api_item in zip(db_records, api_items):
        assert api_item["shipment_id"] == db_row.shipment_id
        assert api_item["order_id"] == db_row.order_id
        assert api_item["product"] == db_row.product
        assert api_item["category"] == db_row.category
        assert api_item["supplier"] == db_row.supplier
        assert api_item["origin"] == db_row.origin
        assert api_item["destination"] == db_row.destination
        assert api_item["shipping_mode"] == db_row.shipping_mode
        assert api_item["expected_delivery_days"] == db_row.expected_delivery_days
        assert api_item["days_in_transit"] == db_row.days_in_transit
        assert api_item["sales"] == db_row.sales
        assert api_item["order_value"] == db_row.sales
        assert api_item["profit"] == db_row.profit
        assert api_item["delivery_status"] == db_row.delivery_status
        assert api_item["status"] == db_row.delivery_status
        assert api_item["late_delivery_risk"] == db_row.late_delivery_risk
        assert api_item["delay_risk"] == db_row.delay_risk
        assert api_item["customer_segment"] == db_row.customer_segment


def test_post_decision_saves_in_sqlite_and_get_decisions_retrieves_it(test_db):
    first_shipment = test_db.query(Shipment).first()
    assert first_shipment is not None
    valid_shipment_id = first_shipment.shipment_id

    # 1. POST /decisions
    save_res = save_decision(
        DecisionRequest(
            shipment_id=valid_shipment_id,
            selected_option="air_freight",
            estimated_cost=2150.0,
        ),
        db=test_db,
    )
    assert save_res["message"] == "Manager decision saved successfully"
    decision_id = save_res["decision"]["decision_id"]

    # 2. Verify directly in SQLite decisions table
    stored_record = test_db.query(Decision).filter(Decision.decision_id == decision_id).first()
    assert stored_record is not None
    assert stored_record.shipment_id == valid_shipment_id
    assert stored_record.selected_option == "air_freight"
    assert stored_record.estimated_cost == 2150.0

    # 3. GET /decisions confirmation
    retrieved = get_decisions(db=test_db)
    matched = [d for d in retrieved["decisions"] if d["decision_id"] == decision_id]
    assert len(matched) == 1
    assert matched[0]["shipment_id"] == valid_shipment_id
    assert matched[0]["selected_option"] == "air_freight"
    assert matched[0]["estimated_cost"] == 2150.0


def test_post_recommendations_valid_payload():
    req = RecommendationRequest(
        shipment_id=101,
        expected_delivery_days=14,
        days_in_transit=6,
        shipping_cost=3000.0,
        delay_risk="Low",
    )
    res = get_recommendations(req)

    assert res["shipment_id"] == 101
    assert res["expected_delivery_days"] == 14
    assert res["days_in_transit"] == 6
    assert res["shipping_cost"] == 3000.0
    assert res["total_recommendations"] == 3
    assert len(res["recommendations"]) == 3

    options = {item["id"]: item for item in res["recommendations"]}
    assert "air_freight" in options
    assert "secondary_supplier" in options
    assert "delay_launch" in options

    # Check that estimated costs and transit reductions are present
    assert options["air_freight"]["estimated_cost"] > 0
    assert options["air_freight"]["transit_reduction_days"] > 0
    assert options["air_freight"]["new_delivery_days"] < 14
    assert options["air_freight"]["projected_delay_days"] == 0
    assert options["air_freight"]["projected_delay_risk"] == "Low"

    # For Low risk and not overdue, secondary_supplier is recommended
    assert options["secondary_supplier"]["recommended"] is True


def test_post_recommendations_overdue_recommends_air_freight():
    req = RecommendationRequest(
        shipment_id=102,
        expected_delivery_days=10,
        days_in_transit=12,
        shipping_cost=4000.0,
        delay_risk="High",
    )
    res = get_recommendations(req)

    assert res["current_delay_days"] == 2
    assert res["current_delay_risk"] == "High"

    options = {item["id"]: item for item in res["recommendations"]}
    # Air freight should be AI recommended for overdue/High risk shipments
    assert options["air_freight"]["recommended"] is True


def test_post_recommendations_invalid_inputs():
    with pytest.raises(HTTPException) as exc:
        get_recommendations(
            RecommendationRequest(
                expected_delivery_days=0,
                days_in_transit=5,
                shipping_cost=1000.0,
            )
        )
    assert exc.value.status_code == 400

    with pytest.raises(HTTPException) as exc:
        get_recommendations(
            RecommendationRequest(
                expected_delivery_days=10,
                days_in_transit=-1,
                shipping_cost=1000.0,
            )
        )
    assert exc.value.status_code == 400

    with pytest.raises(HTTPException) as exc:
        get_recommendations(
            RecommendationRequest(
                expected_delivery_days=10,
                days_in_transit=5,
                shipping_cost=-500.0,
            )
        )
    assert exc.value.status_code == 400


def test_get_outcome_evaluation_empty_state(test_db):
    eval_res = get_outcome_evaluation(db=test_db)
    assert eval_res["status"] == "success"
    assert eval_res["total_decisions"] == 0
    assert eval_res["total_evaluated_outcomes"] == 0
    assert eval_res["pending_evaluations"] == 0
    assert eval_res["evaluation_rate_pct"] == 0.0
    assert eval_res["total_authorized_cost"] == 0.0
    assert eval_res["total_actual_cost"] == 0.0
    assert eval_res["net_cost_savings"] == 0.0
    assert eval_res["on_time_count"] == 0
    assert len(eval_res["strategy_performance"]) == 3
    assert eval_res["evaluations"] == []


def test_get_outcome_evaluation_with_actual_backend_data(test_db):
    shipments = get_shipments(db=test_db)["shipments"]
    s1 = shipments[0]
    s2 = shipments[1]

    # Save 2 decisions
    dec1 = save_decision(
        DecisionRequest(
            shipment_id=s1["shipment_id"],
            selected_option="air_freight",
            estimated_cost=2000.0,
        ),
        db=test_db,
    )["decision"]

    dec2 = save_decision(
        DecisionRequest(
            shipment_id=s2["shipment_id"],
            selected_option="secondary_supplier",
            estimated_cost=1200.0,
        ),
        db=test_db,
    )["decision"]

    # Record outcome only for dec1 (dec2 remains pending)
    # Expected delivery days for s1:
    expected_days = s1["expected_delivery_days"]
    record_outcome(
        OutcomeRequest(
            decision_id=dec1["decision_id"],
            actual_cost=1800.0,
            actual_delivery_days=expected_days - 1,
            notes="Delivered under budget and ahead of time",
        ),
        db=test_db,
    )

    eval_res = get_outcome_evaluation(db=test_db)
    assert eval_res["status"] == "success"
    assert eval_res["total_decisions"] == 2
    assert eval_res["total_evaluated_outcomes"] == 1
    assert eval_res["pending_evaluations"] == 1
    assert eval_res["evaluation_rate_pct"] == 50.0

    # Financial evaluation:
    # dec1 estimated: 2000.0, actual: 1800.0 -> savings = 200.0
    assert eval_res["total_authorized_cost"] == 3200.0
    assert eval_res["total_verified_budget"] == 2000.0
    assert eval_res["total_actual_cost"] == 1800.0
    assert eval_res["net_cost_savings"] == 200.0
    assert eval_res["is_positive_savings"] is True

    # On-time evaluation:
    assert eval_res["on_time_count"] == 1
    assert eval_res["on_time_rate_pct"] == 100.0

    # Strategy breakdown:
    strat_map = {s["key"]: s for s in eval_res["strategy_performance"]}
    assert strat_map["air_freight"]["decisions_count"] == 1
    assert strat_map["air_freight"]["evaluated_count"] == 1
    assert strat_map["air_freight"]["net_savings"] == 200.0
    assert strat_map["secondary_supplier"]["decisions_count"] == 1
    assert strat_map["secondary_supplier"]["evaluated_count"] == 0

    # Detailed evaluation items:
    assert len(eval_res["evaluations"]) == 2
    # Verify first item (dec2, pending evaluation)
    item_dec2 = next(item for item in eval_res["evaluations"] if item["decision_id"] == dec2["decision_id"])
    assert item_dec2["has_outcome"] is False
    assert item_dec2["evaluation_verdict"] == "Pending Evaluation"

    # Verify second item (dec1, verified outcome)
    item_dec1 = next(item for item in eval_res["evaluations"] if item["decision_id"] == dec1["decision_id"])
    assert item_dec1["has_outcome"] is True
    assert item_dec1["actual_cost"] == 1800.0
    assert item_dec1["cost_variance"] == -200.0
    assert item_dec1["is_under_budget"] is True
    assert item_dec1["is_on_time"] is True
    assert item_dec1["evaluation_verdict"] == "Optimal - Under Budget & On Time"


def test_decision_roi_analytics_empty_state(test_db):
    res = get_decision_roi_analytics(db=test_db)
    assert res["status"] == "success"
    kpis = res["kpis"]
    assert kpis["total_decisions"] == 0
    assert kpis["evaluated_decisions"] == 0
    assert kpis["pending_evaluations"] == 0
    assert kpis["successful_decisions"] == 0
    assert kpis["unsuccessful_decisions"] == 0
    assert kpis["decision_success_rate"] == 0.0
    assert kpis["total_verified_savings"] == 0.0
    assert kpis["net_benefit"] == 0.0
    assert kpis["is_roi_calculable"] is False
    assert kpis["roi_percentage"] is None
    assert kpis["average_cost_difference"] == 0.0
    assert "formula" in res["roi_methodology"]


def test_decision_roi_analytics_with_actual_data(test_db):
    shipments = get_shipments(db=test_db)["shipments"]
    s1 = shipments[0]
    s2 = shipments[1]
    s3 = shipments[2]

    # Decision 1: Expected 2000, Actual 1800 (Verified savings = 200, on-time)
    dec1 = save_decision(
        DecisionRequest(shipment_id=s1["shipment_id"], selected_option="air_freight", estimated_cost=2000.0),
        db=test_db
    )["decision"]
    record_outcome(
        OutcomeRequest(decision_id=dec1["decision_id"], actual_cost=1800.0, actual_delivery_days=s1["expected_delivery_days"] - 1, notes="Early & under budget"),
        db=test_db
    )

    # Decision 2: Expected 1500, Actual 1700 (Cost Overrun = 200, but on-time delivery -> Successful)
    dec2 = save_decision(
        DecisionRequest(shipment_id=s2["shipment_id"], selected_option="secondary_supplier", estimated_cost=1500.0),
        db=test_db
    )["decision"]
    record_outcome(
        OutcomeRequest(decision_id=dec2["decision_id"], actual_cost=1700.0, actual_delivery_days=s2["expected_delivery_days"], notes="On-time with surcharge"),
        db=test_db
    )

    # Decision 3: Expected 500, Pending outcome
    dec3 = save_decision(
        DecisionRequest(shipment_id=s3["shipment_id"], selected_option="delay_launch", estimated_cost=500.0),
        db=test_db
    )["decision"]

    res = get_decision_roi_analytics(db=test_db)
    kpis = res["kpis"]

    assert kpis["total_decisions"] == 3
    assert kpis["evaluated_decisions"] == 2
    assert kpis["pending_evaluations"] == 1

    # Both dec1 and dec2 are Successful (dec1 under budget and early; dec2 on-time)
    assert kpis["successful_decisions"] == 2
    assert kpis["unsuccessful_decisions"] == 0
    assert kpis["decision_success_rate"] == 100.0

    # Cost Difference = Expected - Actual
    # dec1: 2000 - 1800 = +200
    # dec2: 1500 - 1700 = -200
    # Average Cost Difference = (200 + (-200)) / 2 = 0.0
    assert kpis["average_cost_difference"] == 0.0
    assert kpis["total_verified_savings"] == 200.0
    assert kpis["total_additional_costs"] == 200.0
    assert kpis["net_benefit"] == 0.0

    # Investment Cost = 2000 + 1500 = 3500
    # ROI = (0 / 3500) * 100 = 0.0%
    assert kpis["investment_cost"] == 3500.0
    assert kpis["is_roi_calculable"] is True
    assert kpis["roi_percentage"] == 0.0

    # On-time delivery count
    assert kpis["on_time_delivery_count"] == 2
    assert kpis["delayed_delivery_count"] == 0

    # Sub-analytics endpoints verification
    cost_res = get_cost_comparison_analytics(db=test_db)
    assert cost_res["status"] == "success"
    assert cost_res["total_expected_cost"] == 3500.0
    assert cost_res["total_actual_cost"] == 3500.0
    assert len(cost_res["shipment_cost_comparison"]) == 3

    deliv_res = get_delivery_performance_analytics(db=test_db)
    assert deliv_res["status"] == "success"
    assert deliv_res["total_evaluated"] == 2
    assert deliv_res["on_time_count"] == 2

    perf_res = get_decision_performance_analytics(db=test_db)
    assert perf_res["status"] == "success"
    assert perf_res["total_decisions"] == 3
    assert perf_res["successful_decisions"] == 2


def test_advanced_shipment_performance_analytics(test_db):
    res = get_shipment_performance_analytics(db=test_db)
    assert res["status"] == "success"
    assert res["total_shipments"] == 25
    # Non-cancelled completed shipments: 25 - 2 (cancelled) = 23
    assert res["cancelled_shipments"] == 2
    assert res["completed_shipments"] == 23
    assert res["delivered_shipments"] == 17
    assert res["delayed_shipments"] == 6
    # On-time rate = 17 / 23 = 73.9%
    assert res["on_time_delivery_rate"] == 73.9
    assert res["average_delivery_time"] > 0
    assert res["average_scheduled_days"] > 0
    assert len(res["status_distribution"]) >= 3
    assert len(res["delay_risk_distribution"]) == 3
    assert len(res["shipments_ledger"]) == 25


def test_supplier_performance_analytics(test_db):
    res = get_supplier_performance_analytics(db=test_db)
    assert res["status"] == "success"
    assert res["total_suppliers"] > 0
    assert len(res["suppliers"]) == res["total_suppliers"]
    first_supp = res["suppliers"][0]
    assert "supplier" in first_supp
    assert "total_shipments" in first_supp
    assert "on_time_rate" in first_supp
    assert "reliability_rating" in first_supp
    assert "is_low_sample_size" in first_supp
    assert "accuracy_notice" in res


def test_shipping_cost_and_methods_analytics(test_db):
    cost_res = get_shipping_cost_trends_analytics(db=test_db)
    assert cost_res["status"] == "success"
    assert cost_res["total_logistics_value"] > 0
    assert len(cost_res["cost_distribution"]) == 5

    method_res = get_shipping_method_comparison_analytics(db=test_db)
    assert method_res["status"] == "success"
    assert len(method_res["shipping_methods"]) >= 2
    for mode in method_res["shipping_methods"]:
        assert mode["total_shipments"] > 0
        assert mode["on_time_rate"] >= 0.0

    master_res = get_advanced_dashboard_analytics(db=test_db)
    assert master_res["status"] == "success"
    assert "shipment_performance" in master_res
    assert "supplier_performance" in master_res
    assert "cost_and_logistics_analytics" in master_res







