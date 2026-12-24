from sqlalchemy import (
    Integer, DateTime, ForeignKey, Enum, func, UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.schema import FetchedValue
from datetime import datetime

from backend.app.database import Base


class Application(Base):
    __tablename__ = "applications"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )

    candidate_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("candidates.id"), nullable=False
    )

    job_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("jobs.id"), nullable=False
    )

    application_status: Mapped[str] = mapped_column(
        Enum(
            "applied",
            "under_review",
            "shortlisted",
            "interview_scheduled",
            "selected",
            "rejected",
            "withdrawn",
            name="application_status_enum"
        ),
        default="applied",
        server_default="applied"
    )

    applied_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.current_timestamp()
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.current_timestamp(),
        server_onupdate=FetchedValue()
    )