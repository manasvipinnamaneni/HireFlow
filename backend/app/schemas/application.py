from pydantic import BaseModel, ConfigDict
from datetime import datetime
from typing import Literal


ApplicationStatus = Literal[
    "applied",
    "under_review",
    "shortlisted",
    "interview_scheduled",
    "selected",
    "rejected",
    "withdrawn"
]


class ApplicationCreate(BaseModel):
    job_id: int


class ApplicationUpdate(BaseModel):
    application_status: ApplicationStatus


class ApplicationResponse(BaseModel):
    id: int
    candidate_id: int
    job_id: int
    application_status: ApplicationStatus
    applied_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)