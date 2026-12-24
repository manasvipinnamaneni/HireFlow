
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.app.database import get_db
from backend.app.models.interview import Interview
from backend.app.models.application import Application
from backend.app.models.recruiter import Recruiter
from backend.app.models.job import Job

from backend.app.schemas.interview import (
    InterviewCreate,
    InterviewUpdate,
    InterviewResponse
)

from backend.app.services.n8n_service import (
    trigger_interview_workflow
)

from backend.app.utils.security import get_current_user

from backend.app.utils.permissions import (
    check_application_access,
    check_interview_access
)

router = APIRouter(
    prefix="/interviews",
    tags=["Interviews"]
)


# 1. Schedule an interview
@router.post("/", response_model=InterviewResponse, status_code=201)
def schedule_interview(
    data: InterviewCreate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to schedule interviews")

    application = check_application_access(
        db, data.application_id, user
    )

    job = db.get(Job, application.job_id)

    if not job:
        raise HTTPException(404, "Associated job not found")

    if user.role == "recruiter":
        recruiter_id = user.id
    else:
        recruiter_id = data.recruiter_id

        recruiter = db.get(Recruiter, recruiter_id)

        if not recruiter:
            raise HTTPException(404, "Recruiter not found")

        if recruiter_id != job.recruiter_id:
            raise HTTPException(
                403,
                "Interview must be assigned to the job owner"
            )

    interview = Interview(
        application_id=data.application_id,
        recruiter_id=recruiter_id,
        interview_round=data.interview_round,
        interview_date=data.interview_date,
        meeting_link=data.meeting_link
    )

    db.add(interview)
    db.commit()
    db.refresh(interview)

    trigger_interview_workflow(
        interview,
        db,
        "interview.scheduled"
    )

    return interview


# 2. Get all interviews visible to the current user
@router.get("/", response_model=list[InterviewResponse])
def get_all_interviews(
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    query = db.query(Interview)

    if user.role == "recruiter":
        query = query.filter(
            Interview.recruiter_id == user.id
        )

    elif user.role == "candidate":
        query = query.join(
            Application,
            Interview.application_id == Application.id
        ).filter(
            Application.candidate_id == user.id
        )

    return query.all()


# 3. Get interview by ID
@router.get("/{interview_id}", response_model=InterviewResponse)
def get_interview(
    interview_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    return check_interview_access(
        db, interview_id, user
    )


# 4. Get interviews for an application
@router.get(
    "/application/{application_id}",
    response_model=list[InterviewResponse]
)
def get_application_interviews(
    application_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    check_application_access(
        db, application_id, user
    )

    return db.query(Interview).filter(
        Interview.application_id == application_id
    ).all()


# 5. Update interview details or status
@router.put("/{interview_id}", response_model=InterviewResponse)
def update_interview(
    interview_id: int,
    data: InterviewUpdate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to update interviews")

    interview = check_interview_access(
        db, interview_id, user
    )

    update_data = data.model_dump(
        exclude_unset=True
    )

    if (
        "interview_date" in update_data
        and update_data["interview_date"] is None
    ):
        raise HTTPException(
            400,
            "Interview date cannot be null"
        )

    original_date = interview.interview_date
    original_status = interview.interview_status

    new_date = update_data.get(
        "interview_date",
        original_date
    )

    new_status = update_data.get(
        "interview_status",
        original_status
    )

    date_changed = new_date != original_date
    status_changed = new_status != original_status

    event_type = None

    if status_changed and new_status == "cancelled":
        event_type = "interview.cancelled"

    elif status_changed and new_status == "completed":
        event_type = "interview.completed"

    elif (
        (date_changed or status_changed)
        and new_status in ["scheduled", "rescheduled"]
    ):
        event_type = "interview.rescheduled"

    for key, value in update_data.items():
        setattr(interview, key, value)

    db.commit()
    db.refresh(interview)

    if event_type:
        trigger_interview_workflow(
            interview,
            db,
            event_type
        )

    return interview


# 6. Delete an interview
@router.delete("/{interview_id}")
def delete_interview(
    interview_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to delete interviews")

    interview = check_interview_access(
        db, interview_id, user
    )

    db.delete(interview)
    db.commit()

    return {
        "message": "Interview deleted successfully",
        "interview_id": interview_id
    }
