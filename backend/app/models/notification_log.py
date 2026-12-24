
from datetime import datetime

from sqlalchemy import (
    Integer,
    String,
    Text,
    DateTime,
    Enum,
    ForeignKey,
    func
)

from sqlalchemy.orm import Mapped, mapped_column

from backend.app.database import Base


class NotificationLog(Base):

    __tablename__ = "notification_logs"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    interview_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("interviews.id", ondelete="CASCADE"),
        nullable=False
    )

    event_type: Mapped[str] = mapped_column(
        String(50),
        nullable=False
    )

    event_key: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        unique=True
    )

    notification_status: Mapped[str] = mapped_column(
        Enum("pending", "sent", "failed"),
        default="pending",
        server_default="pending"
    )

    attempts: Mapped[int] = mapped_column(
        Integer,
        default=0,
        server_default="0"
    )

    response_message: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.current_timestamp()
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )
