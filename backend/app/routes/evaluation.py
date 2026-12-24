
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.database import get_db

from backend.app.models.evaluation import Evaluation

from backend.app.schemas.evaluation import (
    EvaluationCreate,
    EvaluationUpdate,
    EvaluationResponse
)

from backend.app.utils.security import get_current_user

from backend.app.utils.permissions import (
    check_application_access,
    check_evaluation_access
)

router = APIRouter(
    prefix="/evaluations",
    tags=["Evaluations"]
)


# 1. Create Evaluation
@router.post("/", response_model=EvaluationResponse, status_code=201)
def create_evaluation(
    evaluation_data: EvaluationCreate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to create evaluations")

    check_application_access(
        db, evaluation_data.application_id, user
    )

    new_evaluation = Evaluation(
        **evaluation_data.model_dump()
    )

    db.add(new_evaluation)
    db.commit()
    db.refresh(new_evaluation)

    return new_evaluation


# 2. Get All Evaluations
@router.get("/", response_model=list[EvaluationResponse])
def get_all_evaluations(
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role == "candidate":
        raise HTTPException(
            403,
            "Candidates cannot access internal evaluations"
        )

    query = db.query(Evaluation)

    if user.role == "recruiter":
        from backend.app.models.application import Application
        from backend.app.models.job import Job

        query = query.join(
            Application,
            Evaluation.application_id == Application.id
        ).join(
            Job,
            Application.job_id == Job.id
        ).filter(
            Job.recruiter_id == user.id
        )

    return query.all()


# 3. Get Evaluations by Application ID
@router.get(
    "/application/{application_id}",
    response_model=list[EvaluationResponse]
)
def get_evaluations_by_application(
    application_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to access evaluations")

    check_application_access(
        db, application_id, user
    )

    return db.query(Evaluation).filter(
        Evaluation.application_id == application_id
    ).all()


# 4. Get Evaluation by ID
@router.get("/{evaluation_id}", response_model=EvaluationResponse)
def get_evaluation(
    evaluation_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role == "candidate":
        raise HTTPException(
            403,
            "Candidates cannot access internal evaluations"
        )

    return check_evaluation_access(
        db, evaluation_id, user
    )


# 5. Update Evaluation
@router.put("/{evaluation_id}", response_model=EvaluationResponse)
def update_evaluation(
    evaluation_id: int,
    evaluation_data: EvaluationUpdate,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to update evaluations")

    evaluation = check_evaluation_access(
        db, evaluation_id, user
    )

    update_data = evaluation_data.model_dump(
        exclude_unset=True
    )

    for key, value in update_data.items():
        setattr(evaluation, key, value)

    db.commit()
    db.refresh(evaluation)

    return evaluation


# 6. Delete Evaluation
@router.delete("/{evaluation_id}")
def delete_evaluation(
    evaluation_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(403, "Not authorized to delete evaluations")

    evaluation = check_evaluation_access(
        db, evaluation_id, user
    )

    db.delete(evaluation)
    db.commit()

    return {
        "message": "Evaluation deleted successfully"
    }
