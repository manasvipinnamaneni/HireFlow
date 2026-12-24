from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    Numeric,
    JSON,
    ForeignKey,
    func
)

from backend.app.database import Base


class ParsedResume(Base):

    __tablename__ = "parsed_resumes"

    id = Column(
        Integer,
        primary_key=True,
        autoincrement=True
    )

    resume_id = Column(
        Integer,
        ForeignKey("resumes.id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )

    full_name = Column(String(150), nullable=True)

    email = Column(String(255), nullable=True)

    phone = Column(String(30), nullable=True)

    skills = Column(JSON, nullable=True)

    education = Column(JSON, nullable=True)

    experience = Column(JSON, nullable=True)

    projects = Column(JSON, nullable=True)

    total_experience_years = Column(
        Numeric(4, 1),
        default=0
    )

    parsed_at = Column(
        DateTime,
        server_default=func.current_timestamp(),
        onupdate=func.current_timestamp()
    )