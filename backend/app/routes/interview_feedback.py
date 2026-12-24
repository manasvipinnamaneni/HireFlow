
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.database import get_db

from backend.app.models.interview_feedback import InterviewFeedback
from backend.app.models.interview import Interview

from backend.app.schemas.interview_feedback import (
    InterviewFeedbackCreate,
    InterviewFeedbackUpdate,
    InterviewFeedbackResponse
)

from backend.app.utils.security import get_current_user

from backend.app.utils.permissions import (
    check_interview_access,
    check_feedback_access
)

router = APIRouter(
    prefix="/interview-feedback",
    tags=["Interview Feedback"]
)


# 1. Create Interview Feedback
@router.post("/", response_model=InterviewFeedbackResponse, status_code=201)
def create_feedback(
    feedback: InterviewFeedbackCreate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to create feedback")

    check_interview_access(
        db, feedback.interview_id, user
    )

    new_feedback = InterviewFeedback(
        **feedback.model_dump()
    )

    db.add(new_feedback)
    db.commit()
    db.refresh(new_feedback)

    return new_feedback


# 2. Get all feedback visible to the current user
@router.get("/", response_model=list[InterviewFeedbackResponse])
def get_all_feedback(
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role == "candidate":
        raise HTTPException(
            403,
            "Candidates cannot access internal interview feedback"
        )

    query = db.query(InterviewFeedback).join(
        Interview,
        InterviewFeedback.interview_id == Interview.id
    )

    if user.role == "recruiter":
        query = query.filter(
            Interview.recruiter_id == user.id
        )

    return query.all()


# 3. Get Feedback by ID
@router.get("/{feedback_id}", response_model=InterviewFeedbackResponse)
def get_feedback(
    feedback_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    return check_feedback_access(
        db, feedback_id, user
    )


# 4. Update Interview Feedback
@router.put("/{feedback_id}", response_model=InterviewFeedbackResponse)
def update_feedback(
    feedback_id: int,
    feedback_data: InterviewFeedbackUpdate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to update feedback")

    feedback = check_feedback_access(
        db, feedback_id, user
    )

    update_data = feedback_data.model_dump(
        exclude_unset=True
    )

    for key, value in update_data.items():
        setattr(feedback, key, value)

    db.commit()
    db.refresh(feedback)

    return feedback


# 5. Delete Interview Feedback
@router.delete("/{feedback_id}")
def delete_feedback(
    feedback_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to delete feedback")

    feedback = check_feedback_access(
        db, feedback_id, user
    )

    db.delete(feedback)
    db.commit()

    return {
        "message": "Interview feedback deleted successfully"
    }
