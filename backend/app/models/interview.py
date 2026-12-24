from sqlalchemy import (
    Integer, String, DateTime, ForeignKey, Enum, func
)
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime

from backend.app.database import Base


class Interview(Base):
    __tablename__ = "interviews"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )

    application_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("applications.id"), nullable=False
    )

    recruiter_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("recruiters.id"), nullable=False
    )

    interview_round: Mapped[str | None] = mapped_column(
        String(100), nullable=True
    )

    interview_date: Mapped[datetime] = mapped_column(
        DateTime, nullable=False
    )

    meeting_link: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )

    interview_status: Mapped[str] = mapped_column(
        Enum(
            "scheduled",
            "completed",
            "cancelled",
            "rescheduled",
            name="interview_status_enum"
        ),
        default="scheduled",
        server_default="scheduled"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.current_timestamp()
    )