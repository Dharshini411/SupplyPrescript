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
    Rule-based recommendations.
    Delivery-time reductions are temporary illustrative assumptions.
    """

    if not math.isfinite(normal_shipping_cost):
        raise ValueError("Shipping cost must be a finite number")

    if normal_shipping_cost < 0:
        raise ValueError("Shipping cost cannot be negative")

    if expected_delivery_days <= 0:
        raise ValueError("Expected delivery days must be greater than zero")

    if days_in_transit < 0:
        raise ValueError("Days in transit cannot be negative")

    risk = delay_risk.strip().lower()

    if risk not in ["low", "medium", "high"]:
        raise ValueError("Delay risk must be Low, Medium, or High")

    remaining_days = max(expected_delivery_days - days_in_transit, 0)
    current_delay_days = max(days_in_transit - expected_delivery_days, 0)

    if risk == "low":
        return {
            "delay_risk": "Low",
            "message": "Shipment is within its expected timeline. Continue monitoring.",
            "estimated_remaining_days": remaining_days,
            "current_delay_days": current_delay_days,
            "total_recommendations": 0,
            "recommendations": []
        }

    recommendations = []

    # Temporary illustrative assumptions
    alternatives = [
        {
            "option": "secondary_supplier",
            "cost_multiplier": 1.5,
            "time_reduction": 3,
            "description": "Arrange supply from a secondary supplier"
        },
        {
            "option": "delay_launch",
            "cost_multiplier": 0,
            "time_reduction": 0,
            "description": "Delay the product launch to accommodate shipment"
        }
    ]

    if risk == "high":
        alternatives.append({
            "option": "air_freight",
            "cost_multiplier": 2.5,
            "time_reduction": 5,
            "description": "Use air freight to speed up delivery"
        })

    for alternative in alternatives:
        reduction = alternative["time_reduction"]

        recommendations.append({
            "option": alternative["option"],
            "estimated_cost": round(
                normal_shipping_cost * alternative["cost_multiplier"], 2
            ),
            "estimated_transit_time_reduction_days": reduction,
            "projected_remaining_days": max(remaining_days - reduction, 0),
            "projected_delay_days": max(current_delay_days - reduction, 0),
            "description": alternative["description"]
        })

    recommendations.sort(key=lambda item: item["estimated_cost"])

    return {
        "delay_risk": risk.capitalize(),
        "message": "Recommendations use temporary rule-based cost and time assumptions.",
        "estimated_remaining_days": remaining_days,
        "current_delay_days": current_delay_days,
        "total_recommendations": len(recommendations),
        "recommendations": recommendations
    }
