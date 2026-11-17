
import unittest

from fastapi.testclient import TestClient
from main import app


client = TestClient(app)


class TestSupplyPrescriptAPI(unittest.TestCase):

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
                "expected_delivery_days": 14,
                "days_in_transit": 11
            }
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["delay_risk"], "Medium")

    def test_predict_delay_invalid_input(self):
        response = client.post(
            "/predict-delay",
            json={
                "expected_delivery_days": 0,
                "days_in_transit": 5
            }
        )

        self.assertEqual(response.status_code, 400)

    def test_predict_delay_missing_field(self):
        response = client.post(
            "/predict-delay",
            json={
                "expected_delivery_days": 14
            }
        )

        self.assertEqual(response.status_code, 422)

    def test_recommendations_endpoint(self):
        response = client.post(
            "/recommendations",
            json={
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

    def test_recommendations_high_risk(self):
        response = client.post(
            "/recommendations",
            json={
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
                "expected_delivery_days": 14,
                "days_in_transit": 11
            }
        )

        self.assertEqual(response.status_code, 422)

    def test_predict_delay_negative_transit_days(self):
        response = client.post(
            "/predict-delay",
            json={
                "expected_delivery_days": 14,
                "days_in_transit": -1
            }
        )

        self.assertEqual(response.status_code, 400)

    def test_recommendations_negative_shipping_cost(self):
        response = client.post(
            "/recommendations",
            json={
                "expected_delivery_days": 14,
                "days_in_transit": 11,
                "normal_shipping_cost": -5000
            }
        )

        self.assertEqual(response.status_code, 400)
if __name__ == "__main__":
    unittest.main()
