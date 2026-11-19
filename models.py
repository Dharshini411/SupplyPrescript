
from sqlalchemy import Column, Integer, String, Float, ForeignKey
from database import Base


class Decision(Base):
    __tablename__ = "decisions"

    decision_id = Column(Integer, primary_key=True, index=True)
    shipment_id = Column(Integer, nullable=False)
    selected_option = Column(String, nullable=False)
    estimated_cost = Column(Float, nullable=False)
    estimated_delivery_days = Column(Integer, nullable=True)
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
