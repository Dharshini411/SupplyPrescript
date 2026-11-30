import unittest

from services.optimization_service import generate_recommendations


class TestOptimizationService(unittest.TestCase):

    def test_low_risk_returns_no_recommendations(self):
        result = generate_recommendations("Low", 5000, 14, 5)
        self.assertEqual(result["delay_risk"], "Low")
        self.assertEqual(result["total_recommendations"], 0)
        self.assertEqual(result["recommendations"], [])

    def test_medium_risk_returns_two_recommendations(self):
        result = generate_recommendations("Medium", 5000, 14, 11)
        self.assertEqual(result["delay_risk"], "Medium")
        self.assertEqual(result["total_recommendations"], 2)

    def test_high_risk_returns_three_recommendations(self):
        result = generate_recommendations("High", 5000, 14, 15)
        self.assertEqual(result["delay_risk"], "High")
        self.assertEqual(result["total_recommendations"], 3)
        options = [item["option"] for item in result["recommendations"]]
        self.assertIn("air_freight", options)

    def test_negative_shipping_cost_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Medium", -500, 14, 11)

    def test_zero_expected_delivery_days_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Medium", 5000, 0, 5)

    def test_negative_transit_days_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Medium", 5000, 14, -1)

    def test_invalid_risk_level_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Critical", 5000, 14, 11)

    def test_nan_shipping_cost_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Medium", float("nan"), 14, 11)

    def test_infinite_shipping_cost_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Medium", float("inf"), 14, 11)

    def test_boolean_shipping_cost_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Medium", True, 14, 11)

    def test_string_shipping_cost_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Medium", "5000", 14, 11)

    def test_boolean_expected_delivery_days_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Medium", 5000, True, 5)

    def test_decimal_expected_delivery_days_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations("Medium", 5000, 14.5, 5)

    def test_invalid_risk_type_raises_error(self):
        with self.assertRaises(ValueError):
            generate_recommendations(None, 5000, 14, 11)

if __name__ == "__main__":
    unittest.main()
