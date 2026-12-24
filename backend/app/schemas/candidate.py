from pydantic import BaseModel, EmailStr, Field, ConfigDict
from datetime import datetime
from typing import Any


class CandidateCreate(BaseModel):
    full_name: str
    email: EmailStr
    phone: str | None = None
    location: str | None = None


class CandidateUpdate(BaseModel):
    full_name: str | None = None
    email: EmailStr | None = None
    phone: str | None = None
    location: str | None = None
    headline: str | None = None
    professional_summary: str | None = None
    skills: list[str] | None = None
    education: list[Any] | None = None
    experience: list[Any] | None = None
    projects: list[Any] | None = None
    certifications: list[Any] | None = None
    languages: list[str] | None = None
    professional_links: dict[str, Any] | None = None
    job_preferences: dict[str, Any] | None = None


class CandidateResponse(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str | None = None
    location: str | None = None
    headline: str | None = None
    professional_summary: str | None = None
    skills: list[str] | None = None
    education: list[Any] | None = None
    experience: list[Any] | None = None
    projects: list[Any] | None = None
    certifications: list[Any] | None = None
    languages: list[str] | None = None
    professional_links: dict[str, Any] | None = None
    job_preferences: dict[str, Any] | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)
