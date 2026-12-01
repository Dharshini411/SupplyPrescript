def validate_predictions(predictions):
    valid_values = {0, 1}

    if len(predictions) == 0:
        raise ValueError("Prediction output is empty")

    invalid = set(predictions) - valid_values

    if invalid:
        raise ValueError(
            f"Invalid prediction values: {invalid}"
        )

    print("Prediction validation successful!")
    return True
