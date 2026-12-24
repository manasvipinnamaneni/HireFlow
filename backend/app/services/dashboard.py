
from datetime import datetime

from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.models.candidate import Candidate
from backend.app.models.recruiter import Recruiter
from backend.app.models.job import Job
from backend.app.models.application import Application
from backend.app.models.interview import Interview
from backend.app.models.evaluation import Evaluation


# ============================================================
# RECRUITER DASHBOARD SERVICES
# ============================================================

def get_dashboard_overview(db: Session, recruiter: Recruiter):

    total_candidates = db.query(
        func.count(func.distinct(Application.candidate_id))
    ).join(
        Job, Application.job_id == Job.id
    ).filter(
        Job.recruiter_id == recruiter.id
    ).scalar() or 0

    total_applications = db.query(
        func.count(Application.id)
    ).join(
        Job, Application.job_id == Job.id
    ).filter(
        Job.recruiter_id == recruiter.id
    ).scalar() or 0

    open_jobs = db.query(
        func.count(Job.id)
    ).filter(
        Job.recruiter_id == recruiter.id,
        Job.status == "open"
    ).scalar() or 0

    total_interviews = db.query(
        func.count(Interview.id)
    ).join(
        Application,
        Interview.application_id == Application.id
    ).join(
        Job,
        Application.job_id == Job.id
    ).filter(
        Job.recruiter_id == recruiter.id
    ).scalar() or 0

    upcoming_interviews = db.query(
        func.count(Interview.id)
    ).join(
        Application,
        Interview.application_id == Application.id
    ).join(
        Job,
        Application.job_id == Job.id
    ).filter(
        Job.recruiter_id == recruiter.id,
        Interview.recruiter_id == recruiter.id,
        Interview.interview_status.in_(["scheduled", "rescheduled"]),
        Interview.interview_date >= datetime.now()
    ).scalar() or 0

    return {
        "total_candidates": total_candidates,
        "total_applications": total_applications,
        "open_jobs": open_jobs,
        "total_interviews": total_interviews,
        "upcoming_interviews": upcoming_interviews
    }


def get_application_status_distribution(db: Session, recruiter: Recruiter):

    statuses = [
        "applied",
        "under_review",
        "shortlisted",
        "interview_scheduled",
        "selected",
        "rejected",
        "withdrawn"
    ]

    results = db.query(
        Application.application_status,
        func.count(Application.id)
    ).join(
        Job, Application.job_id == Job.id
    ).filter(
        Job.recruiter_id == recruiter.id
    ).group_by(
        Application.application_status
    ).all()

    counts = {status: count for status, count in results}

    return [
        {"status": status, "count": counts.get(status, 0)}
        for status in statuses
    ]


def get_recent_applications(db: Session, recruiter: Recruiter, limit: int = 10):

    results = db.query(
        Application,
        Candidate.full_name,
        Candidate.email,
        Job.title
    ).join(
        Candidate, Application.candidate_id == Candidate.id
    ).join(
        Job, Application.job_id == Job.id
    ).filter(
        Job.recruiter_id == recruiter.id
    ).order_by(
        Application.applied_at.desc()
    ).limit(limit).all()

    return [
        {
            "application_id": application.id,
            "candidate_name": candidate_name,
            "candidate_email": candidate_email,
            "job_title": job_title,
            "application_status": application.application_status,
            "applied_at": application.applied_at
        }
        for application, candidate_name, candidate_email, job_title in results
    ]


def get_upcoming_interviews(db: Session, recruiter: Recruiter, limit: int = 10):

    results = db.query(
        Interview,
        Candidate.full_name,
        Candidate.email,
        Job.title
    ).join(
        Application, Interview.application_id == Application.id
    ).join(
        Candidate, Application.candidate_id == Candidate.id
    ).join(
        Job, Application.job_id == Job.id
    ).filter(
        Job.recruiter_id == recruiter.id,
        Interview.recruiter_id == recruiter.id,
        Interview.interview_status.in_(["scheduled", "rescheduled"]),
        Interview.interview_date >= datetime.now()
    ).order_by(
        Interview.interview_date.asc()
    ).limit(limit).all()

    return [
        {
            "interview_id": interview.id,
            "candidate_name": candidate_name,
            "candidate_email": candidate_email,
            "job_title": job_title,
            "interview_round": interview.interview_round,
            "interview_date": interview.interview_date,
            "interview_status": interview.interview_status,
            "meeting_link": interview.meeting_link
        }
        for interview, candidate_name, candidate_email, job_title in results
    ]


def get_top_candidates(db: Session, recruiter: Recruiter, limit: int = 10):

    results = db.query(
        Evaluation,
        Application.id,
        Candidate.full_name,
        Job.title
    ).join(
        Application, Evaluation.application_id == Application.id
    ).join(
        Candidate, Application.candidate_id == Candidate.id
    ).join(
        Job, Application.job_id == Job.id
    ).filter(
        Job.recruiter_id == recruiter.id,
        Evaluation.match_score.isnot(None)
    ).order_by(
        Evaluation.match_score.desc()
    ).limit(limit).all()

    return [
        {
            "application_id": application_id,
            "candidate_name": candidate_name,
            "job_title": job_title,
            "match_score": float(evaluation.match_score),
            "evaluation_status": evaluation.evaluation_status,
            "ai_summary": evaluation.ai_summary
        }
        for evaluation, application_id, candidate_name, job_title in results
    ]


# ============================================================
# ADMIN DASHBOARD SERVICES
# ============================================================

def get_admin_dashboard_overview(db: Session):

    return {
        "total_recruiters": db.query(func.count(Recruiter.id)).scalar() or 0,

        "pending_recruiters": db.query(func.count(Recruiter.id)).filter(
            Recruiter.approval_status == "pending"
        ).scalar() or 0,

        "approved_recruiters": db.query(func.count(Recruiter.id)).filter(
            Recruiter.approval_status == "approved"
        ).scalar() or 0,

        "total_candidates": db.query(
            func.count(Candidate.id)
        ).scalar() or 0,

        "total_jobs": db.query(func.count(Job.id)).scalar() or 0,

        "pending_jobs": db.query(func.count(Job.id)).filter(
            Job.status == "pending"
        ).scalar() or 0,

        "open_jobs": db.query(func.count(Job.id)).filter(
            Job.status == "open"
        ).scalar() or 0,

        "total_applications": db.query(
            func.count(Application.id)
        ).scalar() or 0,

        "total_interviews": db.query(
            func.count(Interview.id)
        ).scalar() or 0
    }


def get_admin_application_status_distribution(db: Session):

    results = db.query(
        Application.application_status,
        func.count(Application.id)
    ).group_by(
        Application.application_status
    ).all()

    return [
        {"status": status, "count": count}
        for status, count in results
    ]


def get_admin_job_status_distribution(db: Session):

    results = db.query(
        Job.status,
        func.count(Job.id)
    ).group_by(
        Job.status
    ).all()

    return [
        {"status": status, "count": count}
        for status, count in results
    ]


def get_admin_recent_applications(db: Session, limit: int = 10):

    results = db.query(
        Application,
        Candidate.full_name,
        Candidate.email,
        Job.title,
        Recruiter.full_name
    ).join(
        Candidate, Application.candidate_id == Candidate.id
    ).join(
        Job, Application.job_id == Job.id
    ).join(
        Recruiter, Job.recruiter_id == Recruiter.id
    ).order_by(
        Application.applied_at.desc()
    ).limit(limit).all()

    return [
        {
            "application_id": application.id,
            "candidate_name": candidate_name,
            "candidate_email": candidate_email,
            "job_title": job_title,
            "recruiter_name": recruiter_name,
            "application_status": application.application_status,
            "applied_at": application.applied_at
        }
        for (
            application,
            candidate_name,
            candidate_email,
            job_title,
            recruiter_name
        ) in results
    ]


def get_admin_upcoming_interviews(db: Session, limit: int = 10):

    results = db.query(
        Interview,
        Candidate.full_name,
        Job.title,
        Recruiter.full_name
    ).join(
        Application, Interview.application_id == Application.id
    ).join(
        Candidate, Application.candidate_id == Candidate.id
    ).join(
        Job, Application.job_id == Job.id
    ).join(
        Recruiter, Job.recruiter_id == Recruiter.id
    ).filter(
        Interview.interview_status.in_(["scheduled", "rescheduled"]),
        Interview.interview_date >= datetime.now()
    ).order_by(
        Interview.interview_date.asc()
    ).limit(limit).all()

    return [
        {
            "interview_id": interview.id,
            "candidate_name": candidate_name,
            "job_title": job_title,
            "recruiter_name": recruiter_name,
            "interview_round": interview.interview_round,
            "interview_date": interview.interview_date,
            "interview_status": interview.interview_status
        }
        for (
            interview,
            candidate_name,
            job_title,
            recruiter_name
        ) in results
    ]
