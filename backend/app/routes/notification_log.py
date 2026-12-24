
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models.notification_log import NotificationLog
from backend.app.models.interview import Interview
from backend.app.schemas.notification_log import NotificationLogResponse

from backend.app.utils.security import get_current_user
from backend.app.utils.permissions import check_notification_access


router = APIRouter(
    prefix="/notification-logs",
    tags=["Notification Logs"]
)


@router.get("/", response_model=list[NotificationLogResponse])
def get_notification_logs(
    interview_id: int | None = Query(default=None, gt=0),
    notification_status: str | None = Query(
        default=None,
        pattern="^(pending|sent|failed)$"
    ),
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):

    if user.role == "candidate":
        raise HTTPException(
            status_code=403,
            detail="Candidates cannot access internal notification logs"
        )

    query = db.query(NotificationLog)

    # Recruiters can see only their own interview notification logs.
    if user.role == "recruiter":
        query = query.join(
            Interview,
            NotificationLog.interview_id == Interview.id
        ).filter(
            Interview.recruiter_id == user.id
        )

    if interview_id is not None:
        query = query.filter(
            NotificationLog.interview_id == interview_id
        )

    if notification_status is not None:
        query = query.filter(
            NotificationLog.notification_status == notification_status
        )

    return query.order_by(
        NotificationLog.created_at.desc()
    ).all()


@router.get("/{log_id}", response_model=NotificationLogResponse)
def get_notification_log(
    log_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):

    if user.role == "candidate":
        raise HTTPException(
            status_code=403,
            detail="Candidates cannot access internal notification logs"
        )

    log = check_notification_access(db, log_id, user)

    return log
