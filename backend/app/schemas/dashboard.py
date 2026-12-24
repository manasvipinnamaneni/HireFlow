
from datetime import datetime
from pydantic import BaseModel


# Existing recruiter dashboard schemas

class DashboardOverview(BaseModel):
    total_candidates: int
    total_applications: int
    open_jobs: int
    total_interviews: int
    upcoming_interviews: int


class ApplicationStatusItem(BaseModel):
    status: str
    count: int


class RecentApplication(BaseModel):
    application_id: int
    candidate_name: str
    candidate_email: str
    job_title: str
    application_status: str
    applied_at: datetime


class UpcomingInterview(BaseModel):
    interview_id: int
    candidate_name: str
    candidate_email: str
    job_title: str
    interview_round: str | None
    interview_date: datetime
    interview_status: str
    meeting_link: str | None


class TopCandidate(BaseModel):
    application_id: int
    candidate_name: str
    job_title: str
    match_score: float
    evaluation_status: str
    ai_summary: str | None


# New admin dashboard schemas

class AdminDashboardOverview(BaseModel):
    total_recruiters: int
    pending_recruiters: int
    approved_recruiters: int
    total_candidates: int
    total_jobs: int
    pending_jobs: int
    open_jobs: int
    total_applications: int
    total_interviews: int


class AdminStatusItem(BaseModel):
    status: str
    count: int


class AdminRecentApplication(BaseModel):
    application_id: int
    candidate_name: str
    candidate_email: str
    job_title: str
    recruiter_name: str
    application_status: str
    applied_at: datetime


class AdminUpcomingInterview(BaseModel):
    interview_id: int
    candidate_name: str
    job_title: str
    recruiter_name: str
    interview_round: str | None
    interview_date: datetime
    interview_status: str
