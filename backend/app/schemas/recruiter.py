
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from datetime import datetime


class RecruiterCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    company_name: str | None = Field(
        default=None,
        max_length=150
    )


class RecruiterUpdate(BaseModel):
    full_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=150
    )

    company_name: str | None = Field(default=None, max_length=150)
    company_website: str | None = Field(default=None, max_length=255)
    company_industry: str | None = Field(default=None, max_length=150)
    company_size: str | None = Field(default=None, max_length=80)
    company_location: str | None = Field(default=None, max_length=180)
    company_description: str | None = Field(default=None, max_length=5000)
    company_linkedin: str | None = Field(default=None, max_length=255)
    company_logo_url: str | None = Field(default=None, max_length=500)


class RecruiterResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    company_name: str | None
    company_website: str | None = None
    company_industry: str | None = None
    company_size: str | None = None
    company_location: str | None = None
    company_description: str | None = None
    company_linkedin: str | None = None
    company_logo_url: str | None = None
    role: str | None
    approval_status: str
    created_at: datetime | None
    updated_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
