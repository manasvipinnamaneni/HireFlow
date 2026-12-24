from sqlalchemy import (
    Integer, String, DateTime, ForeignKey,
    Numeric, Text, Enum, func
)
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
from decimal import Decimal

from backend.app.database import Base


class InterviewFeedback(Base):

    __tablename__ = "interview_feedback"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    interview_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("interviews.id"),
        nullable=False
    )

    interviewer_name: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True
    )

    technical_score: Mapped[Decimal | None] = mapped_column(
        Numeric(4, 2),
        nullable=True
    )

    communication_score: Mapped[Decimal | None] = mapped_column(
        Numeric(4, 2),
        nullable=True
    )

    problem_solving_score: Mapped[Decimal | None] = mapped_column(
        Numeric(4, 2),
        nullable=True
    )

    strengths: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    weaknesses: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    comments: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    recommendation: Mapped[str | None] = mapped_column(
        Enum(
            "strong_hire",
            "hire",
            "hold",
            "no_hire",
            name="feedback_recommendation_enum"
        ),
        nullable=True
    )

    created_at: Mapped[datetime | None] = mapped_column(
        DateTime,
        server_default=func.current_timestamp()
    )