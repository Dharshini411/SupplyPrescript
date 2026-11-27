def validate_optimization_result(
    recommended_quantity,
    minimum_quantity,
    maximum_quantity
):
    if recommended_quantity < minimum_quantity:
        return False

    if recommended_quantity > maximum_quantity:
        return False

    return True


if __name__ == "__main__":
    result = validate_optimization_result(
        recommended_quantity=50,
        minimum_quantity=10,
        maximum_quantity=100
    )

    print("Optimization result valid:", result)
