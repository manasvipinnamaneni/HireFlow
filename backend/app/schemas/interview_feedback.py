from pydantic import BaseModel, ConfigDict, Field
from typing import Literal
from decimal import Decimal
from datetime import datetime


# Schema for creating interview feedback
class InterviewFeedbackCreate(BaseModel):

    interview_id: int
    interviewer_name: str | None = None

    technical_score: Decimal | None = Field(default=None, ge=0, le=100)
    communication_score: Decimal | None = Field(default=None, ge=0, le=100)
    problem_solving_score: Decimal | None = Field(default=None, ge=0, le=100)

    strengths: str | None = None
    weaknesses: str | None = None
    comments: str | None = None

    recommendation: Literal[
        "strong_hire",
        "hire",
        "hold",
        "no_hire"
    ] | None = None


# Schema for updating interview feedback
class InterviewFeedbackUpdate(BaseModel):

    interviewer_name: str | None = None

    technical_score: Decimal | None = Field(default=None, ge=0, le=100)
    communication_score: Decimal | None = Field(default=None, ge=0, le=100)
    problem_solving_score: Decimal | None = Field(default=None, ge=0, le=100)

    strengths: str | None = None
    weaknesses: str | None = None
    comments: str | None = None

    recommendation: Literal[
        "strong_hire",
        "hire",
        "hold",
        "no_hire"
    ] | None = None


# Schema for returning interview feedback
class InterviewFeedbackResponse(BaseModel):

    id: int
    interview_id: int
    interviewer_name: str | None

    technical_score: Decimal | None
    communication_score: Decimal | None
    problem_solving_score: Decimal | None

    strengths: str | None
    weaknesses: str | None
    comments: str | None

    recommendation: str | None
    created_at: datetime | None

    model_config = ConfigDict(from_attributes=True)