
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.app.database import get_db
from backend.app.models.job import Job
from backend.app.models.recruiter import Recruiter
from backend.app.schemas.job import (
    JobCreate,
    JobUpdate,
    JobResponse
)
from backend.app.utils.security import get_current_user
from backend.app.utils.permissions import check_job_access

from sqlalchemy import select, text
from backend.app.utils.security import (
    get_current_user,
    get_current_candidate
)
router = APIRouter(
    prefix="/jobs",
    tags=["Jobs"]
)


@router.post("/", response_model=JobResponse, status_code=201)
def create_job(
    data: JobCreate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):

    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to create jobs")

    job_data = data.model_dump(exclude={"recruiter_id"})

    if user.role == "recruiter":

        if user.approval_status != "approved":
            raise HTTPException(
                403,
                "Your recruiter account is not approved."
            )

        job_data["recruiter_id"] = user.id

        # Recruiter cannot bypass admin approval.
        job_data["status"] = "pending"

    else:

        if data.recruiter_id is None:
            raise HTTPException(
                422,
                "Admin must provide a recruiter_id"
            )

        recruiter = db.get(Recruiter, data.recruiter_id)

        if not recruiter:
            raise HTTPException(404, "Recruiter not found")

        if recruiter.approval_status != "approved":
            raise HTTPException(
                400,
                "Cannot create a job for an unapproved recruiter."
            )

        job_data["recruiter_id"] = recruiter.id

    job = Job(**job_data)

    db.add(job)

    try:
        db.commit()
        db.refresh(job)

    except IntegrityError:
        db.rollback()
        raise HTTPException(400, "Invalid recruiter ID or job data")

    return job


# Role-aware job listing.
@router.get("/", response_model=list[JobResponse])
def get_jobs(
    status: str | None = None,
    location: str | None = None,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):

    query = select(Job)
    print("DEBUG USER ROLE:", user.role)
    print("DEBUG USER ID:", user.id)
    print("DEBUG OPEN JOB COUNT:", db.query(Job).filter(Job.status == "open").count())    

    if user.role == "candidate":
        query = query.where(Job.status == "open")

    elif user.role == "recruiter":
        query = query.where(
            Job.recruiter_id == user.id
        )

    elif user.role != "admin":
        raise HTTPException(403, "Not authorized")

    # Optional status filtering.
    if status:
        allowed_statuses = {
            "draft",
            "pending",
            "open",
            "closed",
            "rejected"
        }

        if status not in allowed_statuses:
            raise HTTPException(
                400,
                "Invalid job status"
            )

        # Candidates must never access non-open jobs.
        if user.role == "candidate" and status != "open":
            raise HTTPException(403, "Not authorized")

        query = query.where(Job.status == status)

    if location:
        query = query.where(
            Job.location.ilike(f"%{location}%")
        )

    query = query.order_by(Job.created_at.desc())

    return db.scalars(query).all()


# ==========================================
# CANDIDATE SAVED JOBS
# ==========================================

@router.get("/saved")
def get_saved_jobs(
    current_candidate=Depends(get_current_candidate),
    db: Session = Depends(get_db)
):
    result = db.execute(
        text("""
            SELECT j.*
            FROM jobs j
            INNER JOIN saved_jobs s ON s.job_id = j.id
            WHERE s.candidate_id = :candidate_id
            ORDER BY s.saved_at DESC
        """),
        {"candidate_id": current_candidate.id}
    )

    return [dict(row) for row in result.mappings().all()]


@router.post("/{job_id}/save", status_code=201)
def save_job(
    job_id: int,
    current_candidate=Depends(get_current_candidate),
    db: Session = Depends(get_db)
):
    job = db.get(Job, job_id)

    if not job or job.status != "open":
        raise HTTPException(404, "Open job not found")

    existing = db.execute(
        text("""
            SELECT id FROM saved_jobs
            WHERE candidate_id = :candidate_id
            AND job_id = :job_id
        """),
        {
            "candidate_id": current_candidate.id,
            "job_id": job_id
        }
    ).first()

    if existing:
        return {"message": "Job is already saved"}

    db.execute(
        text("""
            INSERT INTO saved_jobs (candidate_id, job_id)
            VALUES (:candidate_id, :job_id)
        """),
        {
            "candidate_id": current_candidate.id,
            "job_id": job_id
        }
    )

    db.commit()

    return {"message": "Job saved successfully", "job_id": job_id}


@router.delete("/{job_id}/save")
def remove_saved_job(
    job_id: int,
    current_candidate=Depends(get_current_candidate),
    db: Session = Depends(get_db)
):
    result = db.execute(
        text("""
            DELETE FROM saved_jobs
            WHERE candidate_id = :candidate_id
            AND job_id = :job_id
        """),
        {
            "candidate_id": current_candidate.id,
            "job_id": job_id
        }
    )

    if result.rowcount == 0:
        raise HTTPException(404, "Saved job not found")

    db.commit()

    return {"message": "Job removed from saved jobs"}

@router.get("/{job_id}", response_model=JobResponse)
def get_job(
    job_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):

    job = check_job_access(db, job_id, user)

    if user.role == "candidate" and job.status != "open":
        raise HTTPException(404, "Job not found")

    return job


@router.put("/{job_id}", response_model=JobResponse)
def update_job(
    job_id: int,
    data: JobUpdate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):

    job = check_job_access(db, job_id, user)

    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized")

    updates = data.model_dump(exclude_unset=True)

    if user.role == "recruiter" and "status" in updates:
        raise HTTPException(
            403,
            "Recruiters cannot change job approval status."
        )

    if user.role == "recruiter":
        if user.approval_status != "approved":
            raise HTTPException(
                403,
                "Your recruiter account is not approved."
            )

        # A rejected job can be resubmitted for review
        # after the recruiter edits its details.
        if job.status == "rejected" and updates:
            job.status = "pending"

    for key, value in updates.items():
        setattr(job, key, value)

    try:
        db.commit()
        db.refresh(job)

    except IntegrityError:
        db.rollback()
        raise HTTPException(400, "Invalid job data")

    return job


@router.delete("/{job_id}")
def delete_job(
    job_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):

    job = check_job_access(db, job_id, user)

    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized")

    try:
        db.delete(job)
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409,
            "Cannot delete job because applications are linked to it"
        )

    return {"message": "Job deleted successfully"}
