
import unittest

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from main import app
from database import Base, get_db
from models import Decision, Outcome


# Create a separate in-memory test database.
test_engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool
)

TestingSessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=test_engine
)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


# Use the temporary database for API tests.
app.dependency_overrides[get_db] = override_get_db

client = TestClient(app)


class TestSupplyPrescriptAPI(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        Base.metadata.create_all(bind=test_engine)
        super().setUpClass()

    def setUp(self):
        db = TestingSessionLocal()
        db.query(Outcome).delete()
        db.query(Decision).delete()
        db.commit()
        db.close()

    def test_home_endpoint(self):
        response = client.get("/")

        self.assertEqual(response.status_code, 200)
        self.assertIn("message", response.json())

    def test_health_endpoint(self):
        response = client.get("/health")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "healthy")
        self.assertEqual(response.json()["database"], "connected")

    def test_shipments_endpoint(self):
        response = client.get("/shipments")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["total"], 2)

    def test_predict_delay_endpoint(self):
        response = client.post(
            "/predict-delay",
            json={
                "shipping_mode": "Standard Class",
                "market": "USCA",
                "order_region": "West of USA",
                "customer_segment": "Consumer",
                "order_date": "2026-11-21",
                "n_items": 2,
                "total_quantity": 3,
                "total_sales": 250,
                "total_discount": 20,
                "total_order_value": 230,
                "total_profit": 40
            }
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("late_probability", response.json())
        self.assertIn("predicted_late", response.json())
        self.assertGreaterEqual(response.json()["late_probability"], 0)
        self.assertLessEqual(response.json()["late_probability"], 1)

    def test_predict_delay_invalid_input(self):
        response = client.post(
            "/predict-delay",
            json={
                "shipping_mode": "Invalid Mode",
                "market": "USCA",
                "order_region": "West of USA",
                "customer_segment": "Consumer",
                "order_date": "2026-11-21",
                "n_items": 2,
                "total_quantity": 3,
                "total_sales": 250,
                "total_discount": 20,
                "total_order_value": 230,
                "total_profit": 40
            }
        )

        self.assertEqual(response.status_code, 422)
        self.assertIn("field", response.json()["detail"])

    def test_predict_delay_missing_field(self):
        response = client.post(
            "/predict-delay",
            json={
                "shipping_mode": "Standard Class",
                "market": "USCA"
            }
        )

        self.assertEqual(response.status_code, 422)

    def test_recommendations_endpoint(self):
        response = client.post(
            "/recommendations",
            json={
                "shipping_mode": "Second Class",
                "market": "USCA",
                "order_region": "West of USA",
                "customer_segment": "Consumer",
                "order_date": "2026-11-21",
                "n_items": 2,
                "total_quantity": 3,
                "total_sales": 250,
                "total_discount": 20,
                "total_order_value": 230,
                "total_profit": 40,
                "expected_delivery_days": 14,
                "days_in_transit": 11,
                "normal_shipping_cost": 5000
            }
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["prediction"]["delay_risk"],
            "Medium"
        )
        self.assertEqual(
            response.json()["optimization"]["total_recommendations"],
            2
        )
    
    
    
    def test_recommendations_low_risk(self):
        response = client.post(
            "/recommendations",
            json={
                "shipping_mode": "Standard Class",
                "market": "USCA",
                "order_region": "West of USA",
                "customer_segment": "Consumer",
                "order_date": "2026-11-21",
                "n_items": 2,
                "total_quantity": 3,
                "total_sales": 250,
                "total_discount": 20,
                "total_order_value": 230,
                "total_profit": 40,
                "expected_delivery_days": 14,
                "days_in_transit": 11,
                "normal_shipping_cost": 5000
            }
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["prediction"]["delay_risk"],
            "Low"
        )
        self.assertEqual(
            response.json()["optimization"]["total_recommendations"],
            0
        )

    
    def test_recommendations_high_risk(self):
        response = client.post(
            "/recommendations",
            json={
                "shipping_mode": "First Class",
                "market": "USCA",
                "order_region": "West of USA",
                "customer_segment": "Consumer",
                "order_date": "2026-11-21",
                "n_items": 2,
                "total_quantity": 3,
                "total_sales": 250,
                "total_discount": 20,
                "total_order_value": 230,
                "total_profit": 40,
                "expected_delivery_days": 14,
                "days_in_transit": 15,
                "normal_shipping_cost": 5000
            }
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["prediction"]["delay_risk"],
            "High"
        )
        self.assertEqual(
            response.json()["optimization"]["total_recommendations"],
            3
        )

    def test_recommendations_missing_field(self):
        response = client.post(
            "/recommendations",
            json={
                "shipping_mode": "Standard Class",
                "market": "USCA"
            }
        )

        self.assertEqual(response.status_code, 422)

   

    def test_delivery_evaluation_slower_than_estimated(self):
        decision_response = client.post(
            "/decisions",
            json={
                "shipment_id": 101,
                "selected_option": "air_freight",
                "estimated_cost": 12500,
                "estimated_delivery_days": 9
            }
        )

        self.assertEqual(decision_response.status_code, 200)

        decision_id = decision_response.json()["decision"]["decision_id"]

        outcome_response = client.post(
            "/outcomes",
            json={
                "decision_id": decision_id,
                "actual_cost": 13000,
                "actual_delivery_days": 11,
                "notes": "Testing slower delivery"
            }
        )

        self.assertEqual(outcome_response.status_code, 200)

        response = client.get(
            f"/decisions/{decision_id}/evaluation"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["delivery_difference_days"], 2
        )
        self.assertEqual(
            response.json()["delivery_status"],
            "Slower than estimated"
        )

    def test_delivery_evaluation_faster_than_estimated(self):
        decision_response = client.post(
            "/decisions",
            json={
                "shipment_id": 101,
                "selected_option": "air_freight",
                "estimated_cost": 12500,
                "estimated_delivery_days": 9
            }
        )

        self.assertEqual(decision_response.status_code, 200)

        decision_id = decision_response.json()["decision"]["decision_id"]

        outcome_response = client.post(
            "/outcomes",
            json={
                "decision_id": decision_id,
                "actual_cost": 12000,
                "actual_delivery_days": 7,
                "notes": "Testing faster delivery"
            }
        )

        self.assertEqual(outcome_response.status_code, 200)

        response = client.get(
            f"/decisions/{decision_id}/evaluation"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["delivery_difference_days"], -2
        )
        self.assertEqual(
            response.json()["delivery_status"],
            "Faster than estimated"
        )

    def test_delivery_evaluation_on_time(self):
        decision_response = client.post(
            "/decisions",
            json={
                "shipment_id": 101,
                "selected_option": "air_freight",
                "estimated_cost": 12500,
                "estimated_delivery_days": 9
            }
        )

        self.assertEqual(decision_response.status_code, 200)

        decision_id = decision_response.json()["decision"]["decision_id"]

        outcome_response = client.post(
            "/outcomes",
            json={
                "decision_id": decision_id,
                "actual_cost": 12500,
                "actual_delivery_days": 9,
                "notes": "Testing on-time delivery"
            }
        )

        self.assertEqual(outcome_response.status_code, 200)

        response = client.get(
            f"/decisions/{decision_id}/evaluation"
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json()["delivery_difference_days"], 0
        )
        self.assertEqual(
            response.json()["delivery_status"],
            "On time"
        )


    def test_evaluation_for_missing_decision(self):
        response = client.get(
            "/decisions/9999/evaluation"
        )

        self.assertEqual(response.status_code, 404)
        self.assertEqual(
            response.json()["detail"],
            "Decision not found"
        )

    def test_evaluation_without_outcome(self):
        decision_response = client.post(
            "/decisions",
            json={
                "shipment_id": 101,
                "selected_option": "air_freight",
                "estimated_cost": 12500,
                "estimated_delivery_days": 9
            }
        )

        self.assertEqual(decision_response.status_code, 200)

        decision_id = (
            decision_response.json()["decision"]["decision_id"]
        )

        response = client.get(
            f"/decisions/{decision_id}/evaluation"
        )

        self.assertEqual(response.status_code, 404)
        self.assertEqual(
            response.json()["detail"],
            "No outcome recorded for this decision"
        )
    def test_evaluation_when_estimated_delivery_is_unavailable(self):
        db = TestingSessionLocal()

        decision = Decision(
            shipment_id=101,
            selected_option="air_freight",
            estimated_cost=12500,
            estimated_delivery_days=None,
            recorded_at="2026-11-20"
        )

        db.add(decision)
        db.commit()
        db.refresh(decision)

        outcome = Outcome(
            decision_id=decision.decision_id,
            actual_cost=13000,
            actual_delivery_days=11,
            notes="Test outcome"
        )

        db.add(outcome)
        db.commit()

        decision_id = decision.decision_id
        db.close()

        response = client.get(
            f"/decisions/{decision_id}/evaluation"
        )

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(
            response.json()["delivery_difference_days"]
        )
        self.assertEqual(
            response.json()["delivery_status"],
            "Unavailable"
        )

if __name__ == "__main__":
    unittest.main()
