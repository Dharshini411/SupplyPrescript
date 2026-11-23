from predict import predict_order, InvalidInputError, SAMPLE_ORDER

cases = {
    "missing field": {k: v for k, v in SAMPLE_ORDER.items() if k != "market"},
    "null value": dict(SAMPLE_ORDER, total_sales=None),
    "text instead of number": dict(SAMPLE_ORDER, n_items="2"),
    "decimal n_items": dict(SAMPLE_ORDER, n_items=2.5),
    "zero quantity": dict(SAMPLE_ORDER, total_quantity=0),
    "bad date": dict(SAMPLE_ORDER, order_date="yesterday"),
    "unknown mode": dict(SAMPLE_ORDER, shipping_mode="Drone"),
    "extra space in region": dict(SAMPLE_ORDER, order_region="US Center "),
    "not an object": "hello",
}
for label, order in cases.items():
    try:
        print(f"{label:<24} -> accepted {predict_order(order)}")
    except InvalidInputError as error:
        print(f"{label:<24} -> rejected, field: {error.field}")