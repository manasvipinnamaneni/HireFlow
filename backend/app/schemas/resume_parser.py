from pydantic import BaseModel, ConfigDict
from datetime import datetime
from decimal import Decimal
from typing import Any


class ParsedResumeResponse(BaseModel):

    id: int
    resume_id: int

    full_name: str | None
    email: str | None
    phone: str | None

    skills: list[str] | None

    education: list[dict[str, Any]] | None

    experience: list[dict[str, Any]] | None

    projects: list[dict[str, Any]] | None

    total_experience_years: Decimal | None

    parsed_at: datetime | None

    model_config = ConfigDict(from_attributes=True)