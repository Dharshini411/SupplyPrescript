def generate_recommendations(
    delay_risk: str,
    normal_shipping_cost: float,
    expected_delivery_days: int,
    days_in_transit: int
):
    """
    Rule-based shipment recommendations using delay risk,
    shipping cost, and estimated remaining delivery time.
    """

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

    if risk == "low":
        return {
            "delay_risk": "Low",
            "message": "Shipment is within its expected timeline. Continue monitoring.",
            "estimated_remaining_days": remaining_days,
            "total_recommendations": 0,
            "recommendations": []
        }

    recommendations = []

    # Secondary supplier
    supplier_days_saved = min(3, remaining_days)

    recommendations.append({
        "option": "secondary_supplier",
        "estimated_cost": round(normal_shipping_cost * 1.5, 2),
        "estimated_days_saved": supplier_days_saved,
        "estimated_remaining_days": remaining_days - supplier_days_saved,
        "description": "Arrange supply from a secondary supplier"
    })

    # Delay launch
    recommendations.append({
        "option": "delay_launch",
        "estimated_cost": 0,
        "estimated_days_saved": 0,
        "estimated_remaining_days": remaining_days,
        "description": "Delay the product launch to accommodate shipment"
    })

    # Air freight for high-risk shipments
    if risk == "high":
        air_freight_days_saved = min(5, remaining_days)

        recommendations.append({
            "option": "air_freight",
            "estimated_cost": round(normal_shipping_cost * 2.5, 2),
            "estimated_days_saved": air_freight_days_saved,
            "estimated_remaining_days": remaining_days - air_freight_days_saved,
            "description": "Use air freight to speed up delivery"
        })

    recommendations.sort(key=lambda item: item["estimated_cost"])

    return {
        "delay_risk": risk.capitalize(),
        "message": "Recovery options generated using rule-based cost and delivery estimates.",
        "estimated_remaining_days": remaining_days,
        "total_recommendations": len(recommendations),
        "recommendations": recommendations
    }