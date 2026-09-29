from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class DrinkMapping(Base):
    __tablename__ = "drink_mappings"
    __table_args__ = (UniqueConstraint("toast_item_guid", name="uq_mapping_toast_guid"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    toast_name: Mapped[str] = mapped_column(String(255), nullable=False)
    toast_item_guid: Mapped[str] = mapped_column(String(64), nullable=False)
    makr_shakr_recipe_id: Mapped[str] = mapped_column(String(64), nullable=False)
    makr_shakr_name: Mapped[str] = mapped_column(String(255), nullable=False)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class RobotRequest(Base):
    __tablename__ = "robot_requests"
    __table_args__ = (
        UniqueConstraint(
            "toast_order_guid",
            "selection_guid",
            "unit_index",
            name="uq_robot_request_unit",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    toast_order_guid: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    selection_guid: Mapped[str] = mapped_column(String(64), nullable=False)
    unit_index: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    toast_item_guid: Mapped[str] = mapped_column(String(64), nullable=False)
    toast_item_name: Mapped[str] = mapped_column(String(255), nullable=False)
    makr_shakr_recipe_id: Mapped[str | None] = mapped_column(String(64))
    order_name: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    makr_shakr_drink_id: Mapped[str | None] = mapped_column(String(64))
    error_message: Mapped[str | None] = mapped_column(Text)
    attempt_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )
