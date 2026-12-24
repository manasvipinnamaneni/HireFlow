
import os

from datetime import datetime, timedelta, timezone

import jwt

from dotenv import load_dotenv
from pwdlib import PasswordHash

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jwt.exceptions import InvalidTokenError

from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models.admin import Admin
from backend.app.models.recruiter import Recruiter
from backend.app.models.candidate import Candidate


load_dotenv()

SECRET_KEY = os.getenv("JWT_SECRET_KEY")
ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")

ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
)

if not SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is missing from .env")


password_hash = PasswordHash.recommended()

bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str):
    return password_hash.hash(password)


def verify_password(plain_password: str, hashed_password: str):
    return password_hash.verify(plain_password, hashed_password)


def create_access_token(data: dict):

    to_encode = data.copy()

    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    to_encode.update({"exp": expire})

    return jwt.encode(
        to_encode,
        SECRET_KEY,
        algorithm=ALGORITHM
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db)
):

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"}
    )

    if credentials is None:
        raise credentials_exception

    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = int(payload.get("sub"))
        role = payload.get("role")

        if role not in ("admin", "recruiter", "candidate"):
            raise credentials_exception

    except (InvalidTokenError, ValueError, TypeError):
        raise credentials_exception

    model_map = {
        "admin": Admin,
        "recruiter": Recruiter,
        "candidate": Candidate
    }

    model = model_map[role]

    user = db.query(model).filter(
        model.id == user_id
    ).first()

    if user is None or user.role != role:
        raise credentials_exception

    # Blocked candidates cannot use existing JWTs.
    if role == "candidate" and user.is_blocked:
        raise HTTPException(
            status_code=403,
            detail="Your candidate account has been blocked. Contact the administrator."
        )

    # Recruiter approval enforcement.
    if (
        role == "recruiter"
        and user.approval_status != "approved"
    ):
        raise HTTPException(
            status_code=403,
            detail="Your recruiter account is not approved."
        )

    return user


def require_role(*allowed_roles):

    def role_checker(current_user=Depends(get_current_user)):

        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource"
            )

        return current_user

    return role_checker


def get_current_admin(
    current_user=Depends(require_role("admin"))
):
    return current_user


def get_current_recruiter(
    current_user=Depends(require_role("recruiter"))
):
    return current_user


def get_current_candidate(
    current_user=Depends(require_role("candidate"))
):
    return current_user


def verify_candidate_access(candidate_id: int, user):
    if user.role == "candidate" and user.id != candidate_id:
        raise HTTPException(
            status_code=403,
            detail="You can only access your own candidate account"
        )


def verify_recruiter_access(recruiter_id: int, user):
    if user.role == "recruiter" and user.id != recruiter_id:
        raise HTTPException(
            status_code=403,
            detail="You can only access your own recruiter resources"
        )
