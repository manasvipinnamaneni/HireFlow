
from sqlalchemy import String, Integer, DateTime, Enum, Text, func
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.schema import FetchedValue
from datetime import datetime

from backend.app.database import Base


class Recruiter(Base):
    __tablename__ = "recruiters"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    full_name: Mapped[str] = mapped_column(
        String(150),
        nullable=False
    )

    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False
    )

    password_hash: Mapped[str] = mapped_column(
        String(255),
        nullable=False
    )

    company_name: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True
    )

    company_website: Mapped[str | None] = mapped_column(String(255), nullable=True)
    company_industry: Mapped[str | None] = mapped_column(String(150), nullable=True)
    company_size: Mapped[str | None] = mapped_column(String(80), nullable=True)
    company_location: Mapped[str | None] = mapped_column(String(180), nullable=True)
    company_description: Mapped[str | None] = mapped_column(Text, nullable=True)
    company_linkedin: Mapped[str | None] = mapped_column(String(255), nullable=True)
    company_logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    role: Mapped[str | None] = mapped_column(
        String(50),
        default="recruiter"
    )

    approval_status: Mapped[str] = mapped_column(
        Enum(
            "pending",
            "approved",
            "rejected",
            name="recruiter_approval_status_enum"
        ),
        default="pending",
        server_default="pending",
        nullable=False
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
