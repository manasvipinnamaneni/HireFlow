
from pydantic import BaseModel
from datetime import datetime
from typing import Literal


JobStatus = Literal[
    "draft",
    "pending",
    "open",
    "closed",
    "rejected"
]


class JobCreate(BaseModel):
    recruiter_id: int | None = None

    title: str
    department: str | None = None
    location: str | None = None
    employment_type: str | None = None
    description: str
    required_skills: list[str] | None = None
    experience_min: float | None = None
    experience_max: float | None = None

    status: JobStatus = "pending"


class JobUpdate(BaseModel):
    title: str | None = None
    department: str | None = None
    location: str | None = None
    employment_type: str | None = None
    description: str | None = None
    required_skills: list[str] | None = None
    experience_min: float | None = None
    experience_max: float | None = None

    status: JobStatus | None = None


class JobResponse(BaseModel):
    id: int
    recruiter_id: int
    title: str
    department: str | None
    location: str | None
    employment_type: str | None
    description: str
    required_skills: list[str] | None
    experience_min: float | None
    experience_max: float | None
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
