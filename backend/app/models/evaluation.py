from sqlalchemy import (
    Integer, DateTime, ForeignKey,
    Numeric, JSON, Text, Enum, func
)
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
from decimal import Decimal

from backend.app.database import Base


class Evaluation(Base):

    __tablename__ = "evaluations"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    application_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("applications.id"),
        nullable=False
    )

    match_score: Mapped[Decimal | None] = mapped_column(
        Numeric(5, 2),
        nullable=True
    )

    skills_matched: Mapped[dict | list | None] = mapped_column(
        JSON,
        nullable=True
    )

    missing_skills: Mapped[dict | list | None] = mapped_column(
        JSON,
        nullable=True
    )

    experience_analysis: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    ai_summary: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    evaluation_status: Mapped[str | None] = mapped_column(
        Enum(
            "pending",
            "completed",
            "failed",
            name="evaluation_status_enum"
        ),
        default="pending",
        server_default="pending",
        nullable=True
    )

    evaluated_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        server_default=func.current_timestamp()
    )