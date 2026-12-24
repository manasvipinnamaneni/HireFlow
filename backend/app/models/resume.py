from sqlalchemy import Integer, String, Text, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime

from backend.app.database import Base


class Resume(Base):
    __tablename__ = "resumes"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )

    candidate_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("candidates.id"), nullable=False
    )

    file_name: Mapped[str] = mapped_column(
        String(255), nullable=False
    )

    file_path: Mapped[str] = mapped_column(
        String(500), nullable=False
    )

    file_type: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )

    extracted_text: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.current_timestamp()
    )