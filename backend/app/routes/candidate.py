
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from pydantic import EmailStr, BaseModel, Field

from backend.app.database import get_db
from backend.app.models.candidate import Candidate
from backend.app.models.application import Application
from backend.app.models.job import Job
from backend.app.schemas.candidate import (
    CandidateCreate,
    CandidateUpdate,
    CandidateResponse
)
from backend.app.utils.security import (
    hash_password,
    get_current_user,
    get_current_admin,
    get_current_recruiter,
    get_current_candidate,
    verify_candidate_access
)

router = APIRouter(prefix="/candidates", tags=["Candidates"])


class CandidateRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: str | None = None
    location: str | None = None


# Public candidate registration
@router.post("/register", status_code=201)
def register_candidate(
    data: CandidateRegister,
    db: Session = Depends(get_db)
):
    existing = db.query(Candidate).filter(
        Candidate.email == str(data.email)
    ).first()

    if existing:
        raise HTTPException(409, "Email already registered")

    candidate = Candidate(
        full_name=data.full_name,
        email=str(data.email),
        password_hash=hash_password(data.password),
        phone=data.phone,
        location=data.location,
        role="candidate"
    )

    db.add(candidate)

    try:
        db.commit()
        db.refresh(candidate)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email already exists")

    return {
        "message": "Candidate registered successfully",
        "id": candidate.id
    }


# Candidate's own complete professional profile
def candidate_profile_payload(candidate: Candidate):
    return {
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
        "professional_links": candidate.professional_links or {"linkedin": "", "github": "", "portfolio": ""},
        "job_preferences": candidate.job_preferences or {"preferred_roles": "", "preferred_locations": "", "work_mode": "Any", "employment_type": "Any", "expected_salary": ""},
    }


@router.get("/me")
def get_candidate_profile(
    current_candidate: Candidate = Depends(get_current_candidate)
):
    return candidate_profile_payload(current_candidate)


@router.put("/me")
def update_my_candidate_profile(
    data: CandidateUpdate,
    current_candidate: Candidate = Depends(get_current_candidate),
    db: Session = Depends(get_db)
):
    updates = data.model_dump(exclude_unset=True)
    # Email is managed by account administration; never change identity fields here.
    updates.pop("email", None)
    for key, value in updates.items():
        setattr(current_candidate, key, value)
    try:
        db.commit()
        db.refresh(current_candidate)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Profile could not be saved because of a data conflict")
    return candidate_profile_payload(current_candidate)


# Create candidate record - admin/recruiter
@router.post("/", response_model=CandidateResponse, status_code=201)
def create_candidate(
    data: CandidateCreate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized")

    candidate = Candidate(**data.model_dump())
    candidate.role = "candidate"

    db.add(candidate)

    try:
        db.commit()
        db.refresh(candidate)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email already exists")

    return candidate


# Candidate listing - admin only
@router.get("/", response_model=list[CandidateResponse])
def get_candidates(
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    return db.scalars(select(Candidate)).all()


# Get candidate by ID
@router.get("/{candidate_id}", response_model=CandidateResponse)
def get_candidate(
    candidate_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    candidate = db.get(Candidate, candidate_id)

    if not candidate:
        raise HTTPException(404, "Candidate not found")

    if user.role == "candidate":
        verify_candidate_access(candidate_id, user)

    elif user.role == "recruiter":
        application = db.query(Application).join(
            Job, Application.job_id == Job.id
        ).filter(
            Application.candidate_id == candidate_id,
            Job.recruiter_id == user.id
        ).first()

        if not application:
            raise HTTPException(403, "You cannot access this candidate")

    return candidate


# Update candidate
@router.put("/{candidate_id}", response_model=CandidateResponse)
def update_candidate(
    candidate_id: int,
    data: CandidateUpdate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    candidate = db.get(Candidate, candidate_id)

    if not candidate:
        raise HTTPException(404, "Candidate not found")

    if user.role == "candidate":
        verify_candidate_access(candidate_id, user)

    elif user.role == "recruiter":
        application = db.query(Application).join(
            Job, Application.job_id == Job.id
        ).filter(
            Application.candidate_id == candidate_id,
            Job.recruiter_id == user.id
        ).first()

        if not application:
            raise HTTPException(403, "You cannot update this candidate")

    updates = data.model_dump(exclude_unset=True)

    # Never allow changing authentication fields through this endpoint.
    updates.pop("password_hash", None)
    updates.pop("role", None)

    for key, value in updates.items():
        setattr(candidate, key, value)

    try:
        db.commit()
        db.refresh(candidate)
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Email already exists")

    return candidate


# Delete candidate - admin only
@router.delete("/{candidate_id}")
def delete_candidate(
    candidate_id: int,
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    candidate = db.get(Candidate, candidate_id)

    if not candidate:
        raise HTTPException(404, "Candidate not found")

    db.delete(candidate)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            409,
            "Cannot delete candidate because related records exist"
        )

    return {"message": "Candidate deleted successfully"}
