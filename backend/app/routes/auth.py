
from fastapi import APIRouter, Depends, HTTPException, Form
from sqlalchemy.orm import Session

from backend.app.database import get_db

from backend.app.models.admin import Admin
from backend.app.models.recruiter import Recruiter
from backend.app.models.candidate import Candidate

from backend.app.utils.security import (
    verify_password,
    create_access_token,
    get_current_user
)

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.post("/login")
def login(
    username: str = Form(...),
    password: str = Form(...),
    role: str = Form(...),
    db: Session = Depends(get_db)
):

    models = {
        "admin": Admin,
        "recruiter": Recruiter,
        "candidate": Candidate
    }

    if role not in models:
        raise HTTPException(
            status_code=400,
            detail="Invalid account role"
        )

    model = models[role]

    user = db.query(model).filter(
        model.email == username
    ).first()

    if (
        not user
        or not user.password_hash
        or not verify_password(password, user.password_hash)
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # Candidate blocking check.
    if role == "candidate" and user.is_blocked:
        raise HTTPException(
            status_code=403,
            detail="Your candidate account has been blocked. Contact the administrator."
        )

    # Recruiter approval check.
    if role == "recruiter":

        if user.approval_status == "pending":
            raise HTTPException(
                status_code=403,
                detail="Your recruiter account is awaiting admin approval."
            )

        if user.approval_status == "rejected":
            raise HTTPException(
                status_code=403,
                detail="Your recruiter registration has been rejected."
            )

    access_token = create_access_token({
        "sub": str(user.id),
        "role": role
    })

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": role
    }


@router.get("/me")
def get_logged_in_user(
    current_user=Depends(get_current_user)
):

    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "role": current_user.role
    }
