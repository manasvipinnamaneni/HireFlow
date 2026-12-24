from pydantic import BaseModel, ConfigDict, Field
from typing import Literal
from decimal import Decimal
from datetime import datetime


# Schema for creating an evaluation
class EvaluationCreate(BaseModel):

    application_id: int

    match_score: Decimal | None = Field(
        default=None,
        ge=0,
        le=100
    )

    skills_matched: list[str] | None = None
    missing_skills: list[str] | None = None

    experience_analysis: str | None = None
    ai_summary: str | None = None


# Schema for updating an evaluation
class EvaluationUpdate(BaseModel):

    match_score: Decimal | None = Field(
        default=None,
        ge=0,
        le=100
    )

    skills_matched: list[str] | None = None
    missing_skills: list[str] | None = None

    experience_analysis: str | None = None
    ai_summary: str | None = None

    evaluation_status: Literal[
        "pending",
        "completed",
        "failed"
    ] | None = None


# Schema for returning evaluation details
class EvaluationResponse(BaseModel):

    id: int
    application_id: int

    match_score: Decimal | None

    skills_matched: list[str] | None
    missing_skills: list[str] | None

    experience_analysis: str | None
    ai_summary: str | None

    evaluation_status: str | None
    evaluated_at: datetime | None

    model_config = ConfigDict(from_attributes=True)