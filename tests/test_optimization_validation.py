from src.quality.optimization_validation import (
    validate_optimization_result
)

def test_valid_optimization_result():
    assert validate_optimization_result(
        50, 10, 100
    ) is True


def test_quantity_below_minimum():
    assert validate_optimization_result(
        5, 10, 100
    ) is False


def test_quantity_above_maximum():
    assert validate_optimization_result(
        150, 10, 100
    ) is False
