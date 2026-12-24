
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.database import get_db

from backend.app.models.recruiter import Recruiter

from backend.app.utils.security import (
    get_current_recruiter,
    get_current_admin
)

from backend.app.schemas.dashboard import (
    DashboardOverview,
    ApplicationStatusItem,
    RecentApplication,
    UpcomingInterview,
    TopCandidate,
    AdminDashboardOverview,
    AdminStatusItem,
    AdminRecentApplication,
    AdminUpcomingInterview
)

from backend.app.services.dashboard import (
    get_dashboard_overview,
    get_application_status_distribution,
    get_recent_applications,
    get_upcoming_interviews,
    get_top_candidates,
    get_admin_dashboard_overview,
    get_admin_application_status_distribution,
    get_admin_job_status_distribution,
    get_admin_recent_applications,
    get_admin_upcoming_interviews
)


router = APIRouter(
    prefix="/dashboard",
    tags=["Dashboards"]
)


# ============================================================
# RECRUITER DASHBOARD
# ============================================================

@router.get("/overview", response_model=DashboardOverview)
def dashboard_overview(
    db: Session = Depends(get_db),
    current_recruiter: Recruiter = Depends(get_current_recruiter)
):
    return get_dashboard_overview(db, current_recruiter)


@router.get("/application-status", response_model=list[ApplicationStatusItem])
def application_status(
    db: Session = Depends(get_db),
    current_recruiter: Recruiter = Depends(get_current_recruiter)
):
    return get_application_status_distribution(db, current_recruiter)


@router.get("/recent-applications", response_model=list[RecentApplication])
def recent_applications(
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_recruiter: Recruiter = Depends(get_current_recruiter)
):
    return get_recent_applications(db, current_recruiter, limit)


@router.get("/upcoming-interviews", response_model=list[UpcomingInterview])
def upcoming_interviews(
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_recruiter: Recruiter = Depends(get_current_recruiter)
):
    return get_upcoming_interviews(db, current_recruiter, limit)


@router.get("/top-candidates", response_model=list[TopCandidate])
def top_candidates(
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_recruiter: Recruiter = Depends(get_current_recruiter)
):
    return get_top_candidates(db, current_recruiter, limit)


# ============================================================
# ADMIN DASHBOARD
# ============================================================

@router.get("/admin/overview", response_model=AdminDashboardOverview)
def admin_dashboard_overview(
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    return get_admin_dashboard_overview(db)


@router.get("/admin/application-status", response_model=list[AdminStatusItem])
def admin_application_status(
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    return get_admin_application_status_distribution(db)


@router.get("/admin/job-status", response_model=list[AdminStatusItem])
def admin_job_status(
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    return get_admin_job_status_distribution(db)


@router.get("/admin/recent-applications", response_model=list[AdminRecentApplication])
def admin_recent_applications(
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    return get_admin_recent_applications(db, limit)


@router.get("/admin/upcoming-interviews", response_model=list[AdminUpcomingInterview])
def admin_upcoming_interviews(
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin)
):
    return get_admin_upcoming_interviews(db, limit)
