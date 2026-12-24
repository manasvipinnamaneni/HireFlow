
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from sqlalchemy import or_

from backend.app.database import get_db
from backend.app.models.application import Application
from backend.app.models.candidate import Candidate
from backend.app.models.job import Job
from backend.app.schemas.application import (
    ApplicationCreate,
    ApplicationUpdate,
    ApplicationResponse,
)
from backend.app.utils.security import get_current_user
from backend.app.utils.permissions import (
    check_application_access,
    check_job_access,
)

router = APIRouter(prefix="/applications", tags=["Applications"])


VALID_STATUSES = {
    "applied",
    "under_review",
    "shortlisted",
    "interview_scheduled",
    "selected",
    "rejected",
    "withdrawn",
}


def application_details(application, candidate, job):
    return {
        "id": application.id,
        "candidate_id": candidate.id,
        "candidate_name": candidate.full_name,
        "candidate_email": candidate.email,
        "job_id": job.id,
        "job_title": job.title,
        "application_status": application.application_status,
        "applied_at": application.applied_at,
        "updated_at": application.updated_at,
    }


# =====================================================
# CANDIDATE: APPLY FOR A JOB
# =====================================================

@router.post("/", response_model=ApplicationResponse, status_code=201)
def apply_for_job(
    data: ApplicationCreate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    if user.role != "candidate":
        raise HTTPException(403, "Only candidates can apply for jobs")

    candidate = db.get(Candidate, user.id)

    if not candidate:
        raise HTTPException(404, "Candidate not found")

    job = db.get(Job, data.job_id)

    if not job:
        raise HTTPException(404, "Job not found")

    if job.status != "open":
        raise HTTPException(400, "Job is not open for applications")

    existing = db.query(Application).filter(
        Application.candidate_id == user.id,
        Application.job_id == data.job_id,
    ).first()

    if existing:
        raise HTTPException(409, "You have already applied for this job")

    application = Application(
        candidate_id=user.id,
        job_id=data.job_id,
    )

    try:
        db.add(application)
        db.commit()
        db.refresh(application)
        return application

    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Candidate has already applied for this job")


# =====================================================
# ADMIN: VIEW ALL APPLICATIONS
# =====================================================

@router.get("/admin/all")
def get_admin_applications(
    search: str = "",
    status: str = "all",
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    if user.role != "admin":
        raise HTTPException(403, "Admin access required")

    query = (
        db.query(Application, Candidate, Job)
        .join(Candidate, Application.candidate_id == Candidate.id)
        .join(Job, Application.job_id == Job.id)
    )

    if status != "all":
        if status not in VALID_STATUSES:
            raise HTTPException(400, "Invalid application status")

        query = query.filter(
            Application.application_status == status
        )

    if search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Candidate.full_name.ilike(term),
                Candidate.email.ilike(term),
                Job.title.ilike(term),
            )
        )

    results = query.order_by(
        Application.applied_at.desc()
    ).all()

    return [
        application_details(application, candidate, job)
        for application, candidate, job in results
    ]


# =====================================================
# RECRUITER: VIEW APPLICATIONS FOR OWN JOBS
# =====================================================

@router.get("/recruiter/all")
def get_recruiter_applications(
    search: str = "",
    status: str = "all",
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    if user.role != "recruiter":
        raise HTTPException(403, "Recruiter access required")

    query = (
        db.query(Application, Candidate, Job)
        .join(Candidate, Application.candidate_id == Candidate.id)
        .join(Job, Application.job_id == Job.id)
        .filter(Job.recruiter_id == user.id)
    )

    if status != "all":
        if status not in VALID_STATUSES:
            raise HTTPException(400, "Invalid application status")

        query = query.filter(
            Application.application_status == status
        )

    if search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Candidate.full_name.ilike(term),
                Candidate.email.ilike(term),
                Job.title.ilike(term),
            )
        )

    results = query.order_by(
        Application.applied_at.desc()
    ).all()

    return [
        application_details(application, candidate, job)
        for application, candidate, job in results
    ]


# =====================================================
# CANDIDATE: VIEW OWN APPLICATIONS WITH JOB DETAILS
# =====================================================

@router.get("/candidate/me")
def get_my_applications(
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    if user.role != "candidate":
        raise HTTPException(403, "Candidate access required")

    results = (
        db.query(Application, Candidate, Job)
        .join(Candidate, Application.candidate_id == Candidate.id)
        .join(Job, Application.job_id == Job.id)
        .filter(Application.candidate_id == user.id)
        .order_by(Application.applied_at.desc())
        .all()
    )

    return [
        application_details(application, candidate, job)
        for application, candidate, job in results
    ]


# =====================================================
# EXISTING GENERAL APPLICATION ENDPOINT
# =====================================================

@router.get("/", response_model=list[ApplicationResponse])
def get_all_applications(
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    query = db.query(Application)

    if user.role == "candidate":
        query = query.filter(Application.candidate_id == user.id)

    elif user.role == "recruiter":
        query = query.join(
            Job, Application.job_id == Job.id
        ).filter(Job.recruiter_id == user.id)

    return query.order_by(Application.applied_at.desc()).all()


# =====================================================
# APPLICATIONS FOR A PARTICULAR JOB
# =====================================================

@router.get("/job/{job_id}", response_model=list[ApplicationResponse])
def get_job_applications(
    job_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    if user.role == "candidate":
        raise HTTPException(403, "Candidates cannot view all applicants")

    check_job_access(db, job_id, user)

    return db.query(Application).filter(
        Application.job_id == job_id
    ).order_by(Application.applied_at.desc()).all()


# =====================================================
# APPLICATIONS FOR A PARTICULAR CANDIDATE
# =====================================================

@router.get("/candidate/{candidate_id}", response_model=list[ApplicationResponse])
def get_candidate_applications(
    candidate_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    candidate = db.get(Candidate, candidate_id)

    if not candidate:
        raise HTTPException(404, "Candidate not found")

    if user.role == "candidate" and user.id != candidate_id:
        raise HTTPException(403, "You cannot access these applications")

    query = db.query(Application).filter(
        Application.candidate_id == candidate_id
    )

    if user.role == "recruiter":
        query = query.join(
            Job, Application.job_id == Job.id
        ).filter(Job.recruiter_id == user.id)

    return query.order_by(Application.applied_at.desc()).all()


# =====================================================
# GET APPLICATION BY ID
# =====================================================

@router.get("/{application_id}", response_model=ApplicationResponse)
def get_application(
    application_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return check_application_access(db, application_id, user)


# =====================================================
# ADMIN / RECRUITER: UPDATE STATUS
# =====================================================

@router.put("/{application_id}", response_model=ApplicationResponse)
def update_application(
    application_id: int,
    data: ApplicationUpdate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(
            403, "Only administrators and recruiters can update status"
        )

    application = check_application_access(db, application_id, user)

    application.application_status = data.application_status

    db.commit()
    db.refresh(application)

    return application


# =====================================================
# ADMIN: DELETE APPLICATION
# =====================================================

@router.delete("/admin/{application_id}")
def delete_application(
    application_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    if user.role != "admin":
        raise HTTPException(403, "Admin access required")

    application = db.get(Application, application_id)

    if not application:
        raise HTTPException(404, "Application not found")

    db.delete(application)
    db.commit()

    return {
        "message": "Application deleted successfully",
        "application_id": application_id,
    }


# =====================================================
# CANDIDATE: WITHDRAW OWN APPLICATION
# =====================================================

@router.delete("/{application_id}")
def withdraw_application(
    application_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    if user.role != "candidate":
        raise HTTPException(403, "Only candidates can withdraw applications")

    application = check_application_access(db, application_id, user)

    if application.application_status == "withdrawn":
        raise HTTPException(400, "Application is already withdrawn")

    application.application_status = "withdrawn"

    db.commit()

    return {
        "message": "Application withdrawn successfully",
        "application_id": application_id,
    }
