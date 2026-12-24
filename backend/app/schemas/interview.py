from pydantic import BaseModel, ConfigDict
from datetime import datetime
from typing import Literal


InterviewStatus = Literal[
    "scheduled",
    "completed",
    "cancelled",
    "rescheduled"
]


class InterviewCreate(BaseModel):
    application_id: int
    recruiter_id: int
    interview_round: str | None = None
    interview_date: datetime
    meeting_link: str | None = None


class InterviewUpdate(BaseModel):
    interview_round: str | None = None
    interview_date: datetime | None = None
    meeting_link: str | None = None
    interview_status: InterviewStatus | None = None


class InterviewResponse(BaseModel):
    id: int
    application_id: int
    recruiter_id: int
    interview_round: str | None
    interview_date: datetime
    meeting_link: str | None
    interview_status: InterviewStatus
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)