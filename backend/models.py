from sqlalchemy import Column, Integer, String, Float, ForeignKey

try:
    from .database import Base
except ImportError:
    from database import Base


class Shipment(Base):
    __tablename__ = "shipments"

    shipment_id = Column(Integer, primary_key=True, index=True)
    order_id = Column(String, nullable=False, unique=True)
    product = Column(String, nullable=False)
    category = Column(String, nullable=False)
    supplier = Column(String, nullable=False)
    origin = Column(String, nullable=False)
    destination = Column(String, nullable=False)
    shipping_mode = Column(String, nullable=False)
    expected_delivery_days = Column(Integer, nullable=False)
    days_in_transit = Column(Integer, nullable=False)
    sales = Column(Float, nullable=True)
    profit = Column(Float, nullable=True)
    delivery_status = Column(String, nullable=False)
    late_delivery_risk = Column(Integer, nullable=False)
    delay_risk = Column(String, nullable=False)
    customer_segment = Column(String, nullable=False)


class Decision(Base):
    __tablename__ = "decisions"

    decision_id = Column(Integer, primary_key=True, index=True)
    shipment_id = Column(Integer, nullable=False)
    selected_option = Column(String, nullable=False)
    estimated_cost = Column(Float, nullable=False)
    recorded_at = Column(String, nullable=False)


class Outcome(Base):
    __tablename__ = "outcomes"

    outcome_id = Column(Integer, primary_key=True, index=True)
    decision_id = Column(
        Integer,
        ForeignKey("decisions.decision_id"),
        nullable=False
    )
    actual_cost = Column(Float, nullable=False)
    actual_delivery_days = Column(Integer, nullable=False)
    notes = Column(String, default="")

