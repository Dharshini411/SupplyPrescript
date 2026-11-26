
import unittest

from services.prediction_service import predict_delay


class TestPredictionService(unittest.TestCase):

    def test_low_delay_risk(self):
        result = predict_delay(14, 5)

        self.assertEqual(result["delay_risk"], "Low")
        self.assertEqual(result["expected_delivery_days"], 14)
        self.assertEqual(result["days_in_transit"], 5)

    def test_medium_delay_risk(self):
        result = predict_delay(14, 11)

        self.assertEqual(result["delay_risk"], "Medium")
        self.assertEqual(
            result["message"],
            "Shipment is approaching its delivery deadline"
        )

    def test_high_delay_risk(self):
        result = predict_delay(14, 15)

        self.assertEqual(result["delay_risk"], "High")
        self.assertEqual(result["message"], "Shipment may be delayed")

    def test_zero_expected_days_raises_error(self):
        with self.assertRaises(ValueError):
            predict_delay(0, 5)

    def test_negative_expected_days_raises_error(self):
        with self.assertRaises(ValueError):
            predict_delay(-5, 2)

    def test_negative_elapsed_days_raises_error(self):
        with self.assertRaises(ValueError):
            predict_delay(14, -1)

    def test_exact_delivery_deadline_is_high_risk(self):
        result = predict_delay(14, 14)

        self.assertEqual(result["delay_risk"], "High")

    def test_decimal_expected_days_raises_error(self):
        with self.assertRaises(ValueError):
            predict_delay(14.5, 5)

    def test_decimal_elapsed_days_raises_error(self):
        with self.assertRaises(ValueError):
            predict_delay(14, 5.5)

    def test_boolean_expected_days_raises_error(self):
        with self.assertRaises(ValueError):
            predict_delay(True, 5)

    def test_boolean_elapsed_days_raises_error(self):
        with self.assertRaises(ValueError):
            predict_delay(14, False)


if __name__ == "__main__":
    unittest.main()
