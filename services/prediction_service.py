
def predict_delay(expected_days: int, elapsed_days: int):
    """
    Estimate shipment delay risk using expected and elapsed delivery days.

    Args:
        expected_days (int): Expected delivery duration. Must be greater than zero.
        elapsed_days (int): Number of days elapsed in transit. Must be non-negative.

    Returns:
        dict: Contains delivery duration, delay risk, and a status message.

    Raises:
        ValueError: If either input is not a valid whole number.
    """

    if (
        isinstance(expected_days, bool)
        or isinstance(elapsed_days, bool)
        or not isinstance(expected_days, int)
        or not isinstance(elapsed_days, int)
        or expected_days <= 0
        or elapsed_days < 0
    ):
        raise ValueError("Enter valid whole delivery days")

    if elapsed_days >= expected_days:
        risk = "High"
        message = "Shipment may be delayed"

    elif elapsed_days >= expected_days * 0.75:
        risk = "Medium"
        message = "Shipment is approaching its delivery deadline"

    else:
        risk = "Low"
        message = "Shipment is currently within its expected delivery time"

    return {
        "expected_delivery_days": expected_days,
        "days_in_transit": elapsed_days,
        "delay_risk": risk,
        "message": message
    }
