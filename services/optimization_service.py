
def generate_recommendations(
    delay_risk: str,
    normal_shipping_cost: float
):
    """
    Temporary rule-based optimization service.
    Generates shipment recovery options.
    """

    if normal_shipping_cost < 0:
        raise ValueError("Shipping cost cannot be negative")

    recommendations = []

    # Option 1: Air freight
    air_cost = normal_shipping_cost * 2.5

    recommendations.append({
        "option": "air_freight",
        "estimated_cost": round(air_cost, 2),
        "estimated_delay_reduction_days": 5,
        "description": "Use air freight to speed up delivery"
    })

    # Option 2: Secondary supplier
    supplier_cost = normal_shipping_cost * 1.5

    recommendations.append({
        "option": "secondary_supplier",
        "estimated_cost": round(supplier_cost, 2),
        "estimated_delay_reduction_days": 3,
        "description": "Arrange supply from a secondary supplier"
    })

    # Option 3: Delay launch
    recommendations.append({
        "option": "delay_launch",
        "estimated_cost": 0,
        "estimated_delay_reduction_days": 0,
        "description": "Delay the product launch to accommodate shipment"
    })

    # Sort options from lowest cost to highest cost.
    recommendations.sort(key=lambda item: item["estimated_cost"])

    return {
        "delay_risk": delay_risk,
        "total_recommendations": len(recommendations),
        "recommendations": recommendations
    }
