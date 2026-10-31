
def generate_recommendations(
    delay_risk: str,
    normal_shipping_cost: float
):
    """
    Temporary rule-based optimization service.
    Recommendations depend on shipment delay risk.
    """

    if normal_shipping_cost < 0:
        raise ValueError("Shipping cost cannot be negative")

    risk = delay_risk.strip().lower()

    if risk not in ["low", "medium", "high"]:
        raise ValueError("Delay risk must be Low, Medium, or High")

    recommendations = []

    # Low risk: no immediate intervention required.
    if risk == "low":
        return {
            "delay_risk": "Low",
            "message": "Shipment is within its expected timeline. Continue monitoring.",
            "total_recommendations": 0,
            "recommendations": []
        }

    # Medium and High risk: secondary supplier.
    recommendations.append({
        "option": "secondary_supplier",
        "estimated_cost": round(normal_shipping_cost * 1.5, 2),
        "estimated_delay_reduction_days": 3,
        "description": "Arrange supply from a secondary supplier"
    })

    # Medium and High risk: delay launch.
    recommendations.append({
        "option": "delay_launch",
        "estimated_cost": 0,
        "estimated_delay_reduction_days": 0,
        "description": "Delay the product launch to accommodate shipment"
    })

    # High risk: also consider air freight.
    if risk == "high":
        recommendations.append({
            "option": "air_freight",
            "estimated_cost": round(normal_shipping_cost * 2.5, 2),
            "estimated_delay_reduction_days": 5,
            "description": "Use air freight to speed up delivery"
        })

    recommendations.sort(
        key=lambda item: item["estimated_cost"]
    )

    return {
        "delay_risk": risk.capitalize(),
        "message": "Recovery options generated based on shipment delay risk.",
        "total_recommendations": len(recommendations),
        "recommendations": recommendations
    }
