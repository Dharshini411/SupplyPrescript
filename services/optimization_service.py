
import math

# ML model risk probability thresholds
LOW_MEDIUM = 0.60
MEDIUM_HIGH = 0.90


def generate_recommendations(
    delay_risk: str,
    normal_shipping_cost: float,
    expected_delivery_days: int,
    days_in_transit: int
):
    """
    Generate rule-based shipment recovery recommendations.

    Args:
        delay_risk: Predicted shipment risk (Low, Medium, or High).
        normal_shipping_cost: Normal shipping cost.
        expected_delivery_days: Expected delivery duration.
        days_in_transit: Number of days already spent in transit.

    Returns:
        Dictionary containing shipment risk and recommendations.

    Raises:
        ValueError: If any input is invalid.

    Note:
        Delivery-time reductions and cost multipliers are
        temporary illustrative assumptions.
    """

    # Validate shipping cost.
    if (
        isinstance(normal_shipping_cost, bool)
        or not isinstance(normal_shipping_cost, (int, float))
    ):
        raise ValueError("Shipping cost must be a number")

    if not math.isfinite(normal_shipping_cost):
        raise ValueError("Shipping cost must be a finite number")

    if normal_shipping_cost < 0:
        raise ValueError("Shipping cost cannot be negative")

    # Validate expected delivery days.
    if (
        isinstance(expected_delivery_days, bool)
        or not isinstance(expected_delivery_days, int)
        or expected_delivery_days <= 0
    ):
        raise ValueError(
            "Expected delivery days must be a positive whole number"
        )

    # Validate elapsed transit days.
    if (
        isinstance(days_in_transit, bool)
        or not isinstance(days_in_transit, int)
        or days_in_transit < 0
    ):
        raise ValueError(
            "Days in transit must be a non-negative whole number"
        )

    # Validate delay risk.
    if not isinstance(delay_risk, str):
        raise ValueError("Delay risk must be Low, Medium, or High")

    risk = delay_risk.strip().lower()

    if risk not in ["low", "medium", "high"]:
        raise ValueError("Delay risk must be Low, Medium, or High")

    remaining_days = max(
        expected_delivery_days - days_in_transit, 0
    )

    current_delay_days = max(
        days_in_transit - expected_delivery_days, 0
    )

    # Low-risk shipment: no recovery recommendations required.
    if risk == "low":
        return {
            "delay_risk": "Low",
            "message": (
                "Shipment is within its expected timeline. "
                "Continue monitoring."
            ),
            "estimated_remaining_days": remaining_days,
            "current_delay_days": current_delay_days,
            "total_recommendations": 0,
            "recommendations": []
        }

    recommendations = []

    # Temporary illustrative assumptions.
    alternatives = [
        {
            "option": "secondary_supplier",
            "cost_multiplier": 1.5,
            "time_reduction": 3,
            "description": (
                "Arrange supply from a secondary supplier"
            )
        },
        {
            "option": "delay_launch",
            "cost_multiplier": 0,
            "time_reduction": 0,
            "description": (
                "Delay the product launch to accommodate shipment"
            )
        }
    ]

    # Add air freight for high-risk shipments.
    if risk == "high":
        alternatives.append({
            "option": "air_freight",
            "cost_multiplier": 2.5,
            "time_reduction": 5,
            "description": (
                "Use air freight to speed up delivery"
            )
        })

    # Generate recommendations.
    for alternative in alternatives:
        reduction = alternative["time_reduction"]

        recommendations.append({
            "option": alternative["option"],
            "estimated_cost": round(
                normal_shipping_cost
                * alternative["cost_multiplier"],
                2
            ),
            "estimated_transit_time_reduction_days": reduction,
            "projected_remaining_days": max(
                remaining_days - reduction, 0
            ),
            "projected_delay_days": max(
                current_delay_days - reduction, 0
            ),
            "description": alternative["description"]
        })

    # Sort recommendations by estimated cost.
    recommendations.sort(
        key=lambda item: item["estimated_cost"]
    )

    return {
        "delay_risk": risk.capitalize(),
        "message": (
            "Recommendations use temporary rule-based "
            "cost and time assumptions."
        ),
        "estimated_remaining_days": remaining_days,
        "current_delay_days": current_delay_days,
        "total_recommendations": len(recommendations),
        "recommendations": recommendations
    }
