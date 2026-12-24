
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Literal

from backend.app.database import get_db

from backend.app.models.recruiter import Recruiter
from backend.app.models.job import Job
from backend.app.models.candidate import Candidate

from backend.app.schemas.recruiter import RecruiterResponse
from backend.app.schemas.job import JobResponse

from backend.app.utils.security import get_current_admin


router = APIRouter(
    prefix="/admin",
    tags=["Admin Management"]
)


class RecruiterApprovalUpdate(BaseModel):
    approval_status: Literal["approved", "rejected"]


class JobApprovalUpdate(BaseModel):
    status: Literal["open", "rejected"]


class CandidateBlockUpdate(BaseModel):
    is_blocked: bool


# -------------------------------
# Recruiter management
# -------------------------------

@router.get(
    "/recruiters",
    response_model=list[RecruiterResponse]
)
def list_recruiters(
    approval_status: str | None = Query(default=None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):

    query = db.query(Recruiter)

    if approval_status:
        if approval_status not in (
            "pending",
            "approved",
            "rejected"
        ):
            raise HTTPException(400, "Invalid approval status")

        query = query.filter(
            Recruiter.approval_status == approval_status
        )

    return query.order_by(
        Recruiter.created_at.desc()
    ).all()


@router.patch(
    "/recruiters/{recruiter_id}/approval",
    response_model=RecruiterResponse
)
def update_recruiter_approval(
    recruiter_id: int,
    data: RecruiterApprovalUpdate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):

    recruiter = db.get(Recruiter, recruiter_id)

    if not recruiter:
        raise HTTPException(404, "Recruiter not found")

    recruiter.approval_status = data.approval_status

    db.commit()
    db.refresh(recruiter)

    return recruiter


# -------------------------------
# Job management
# -------------------------------

@router.get(
    "/jobs",
    response_model=list[JobResponse]
)
def list_jobs(
    status: str | None = Query(default=None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):

    query = db.query(Job)

    if status:
        allowed_statuses = {
            "draft",
            "pending",
            "open",
            "closed",
            "rejected"
        }

        if status not in allowed_statuses:
            raise HTTPException(400, "Invalid job status")

        query = query.filter(
            Job.status == status
        )

    return query.order_by(
        Job.created_at.desc()
    ).all()


@router.patch(
    "/jobs/{job_id}/approval",
    response_model=JobResponse
)
def update_job_approval(
    job_id: int,
    data: JobApprovalUpdate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):

    job = db.get(Job, job_id)

    if not job:
        raise HTTPException(404, "Job not found")

    recruiter = db.get(Recruiter, job.recruiter_id)

    if not recruiter or recruiter.approval_status != "approved":
        raise HTTPException(
            400,
            "The job's recruiter must be approved first."
        )

    job.status = data.status

    db.commit()
    db.refresh(job)

    return job


# -------------------------------
# Candidate management
# -------------------------------

@router.get("/candidates")
def list_candidates(
    search: str | None = Query(default=None),
    status: Literal["all", "active", "blocked"] = Query(default="all"),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):

    query = db.query(Candidate)

    if search:
        search_value = f"%{search.strip()}%"

        query = query.filter(
            (Candidate.full_name.ilike(search_value))
            | (Candidate.email.ilike(search_value))
            | (Candidate.location.ilike(search_value))
        )

    if status == "active":
        query = query.filter(
            Candidate.is_blocked.is_(False)
        )

    elif status == "blocked":
        query = query.filter(
            Candidate.is_blocked.is_(True)
        )

    candidates = query.order_by(
        Candidate.created_at.desc()
    ).all()

    return [
        {
            "id": candidate.id,
            "full_name": candidate.full_name,
            "email": candidate.email,
            "phone": candidate.phone,
            "location": candidate.location,
            "role": candidate.role,
            "headline": candidate.headline,
            "professional_summary": candidate.professional_summary,
            "skills": candidate.skills or [],
            "education": candidate.education or [],
            "experience": candidate.experience or [],
            "projects": candidate.projects or [],
            "certifications": candidate.certifications or [],
            "languages": candidate.languages or [],
            "professional_links": candidate.professional_links or {},
            "job_preferences": candidate.job_preferences or {},
            "is_blocked": candidate.is_blocked,
            "created_at": candidate.created_at,
            "updated_at": candidate.updated_at
        }
        for candidate in candidates
    ]


@router.patch("/candidates/{candidate_id}/status")
def update_candidate_status(
    candidate_id: int,
    data: CandidateBlockUpdate,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):

    candidate = db.get(Candidate, candidate_id)

    if not candidate:
        raise HTTPException(
            status_code=404,
            detail="Candidate not found"
        )

    candidate.is_blocked = data.is_blocked

    db.commit()
    db.refresh(candidate)

    return {
        "message": (
            "Candidate blocked successfully"
            if candidate.is_blocked
            else "Candidate unblocked successfully"
        ),
        "id": candidate.id,
        "is_blocked": candidate.is_blocked
    }
