
from sqlalchemy import (
    String, Integer, DateTime, Text, ForeignKey,
    DECIMAL, JSON, Enum, func
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.schema import FetchedValue
from datetime import datetime

from backend.app.database import Base


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    recruiter_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("recruiters.id"),
        nullable=False
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )

    department: Mapped[str | None] = mapped_column(
        String(100)
    )

    location: Mapped[str | None] = mapped_column(
        String(150)
    )

    employment_type: Mapped[str | None] = mapped_column(
        String(50)
    )

    description: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    required_skills: Mapped[list | None] = mapped_column(
        JSON
    )

    experience_min: Mapped[float | None] = mapped_column(
        DECIMAL(4, 1)
    )

    experience_max: Mapped[float | None] = mapped_column(
        DECIMAL(4, 1)
    )

    status: Mapped[str] = mapped_column(
        Enum(
            "draft",
            "pending",
            "open",
            "closed",
            "rejected",
            name="job_status_enum"
        ),
        default="draft",
        server_default="draft"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.current_timestamp()
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.current_timestamp(),
        server_onupdate=FetchedValue()
    )
