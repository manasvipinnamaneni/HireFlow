from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from pydantic import EmailStr

from backend.app.database import get_db

from backend.app.models.recruiter import Recruiter

from backend.app.schemas.recruiter import (
    RecruiterCreate,
    RecruiterUpdate,
    RecruiterResponse,
    TokenResponse
)

from backend.app.utils.security import (
    hash_password,
    verify_password,
    create_access_token,
    get_current_recruiter
)


router = APIRouter(
    prefix="/recruiters",
    tags=["Recruiters"]
)


# 1. Recruiter Registration
@router.post(
    "/register",
    response_model=RecruiterResponse,
    status_code=status.HTTP_201_CREATED
)
def register_recruiter(
    recruiter_data: RecruiterCreate,
    db: Session = Depends(get_db)
):

    # Check whether email already exists
    existing_recruiter = db.query(Recruiter).filter(
        Recruiter.email == str(recruiter_data.email)
    ).first()

    if existing_recruiter:

        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )

    # Hash the password
    hashed_password = hash_password(
        recruiter_data.password
    )

    # Create recruiter
    new_recruiter = Recruiter(
        full_name=recruiter_data.full_name,
        email=str(recruiter_data.email),
        password_hash=hashed_password,
        company_name=recruiter_data.company_name,
        role="recruiter"
    )

    db.add(new_recruiter)
    db.commit()
    db.refresh(new_recruiter)

    return new_recruiter


# 2. Recruiter Login
@router.post(
    "/login",
    response_model=TokenResponse
)
def login_recruiter(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):

    recruiter = db.query(Recruiter).filter(
        Recruiter.email == form_data.username
    ).first()

    if (
        not recruiter
        or not verify_password(
            form_data.password,
            recruiter.password_hash
        )
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    access_token = create_access_token({
        "sub": str(recruiter.id),
        "role": "recruiter"
    })

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }

# 3. Get Logged-in Recruiter Profile
@router.get(
    "/me",
    response_model=RecruiterResponse
)
def get_my_profile(
    current_recruiter: Recruiter = Depends(
        get_current_recruiter
    )
):

    return current_recruiter


# 4. Update Logged-in Recruiter Profile
@router.put(
    "/me",
    response_model=RecruiterResponse
)
def update_my_profile(
    recruiter_data: RecruiterUpdate,
    current_recruiter: Recruiter = Depends(
        get_current_recruiter
    ),
    db: Session = Depends(get_db)
):

    update_data = recruiter_data.model_dump(
        exclude_unset=True
    )

    for key, value in update_data.items():

        setattr(current_recruiter, key, value)

    db.commit()
    db.refresh(current_recruiter)

    return current_recruiter