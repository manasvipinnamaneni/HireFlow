import logging

logger = logging.getLogger(__name__)
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from backend.app.database import engine

from sqlalchemy import text
from sqlalchemy.orm import Session
from fastapi import Depends
from backend.app.database import get_db
# Models
from backend.app.models.recruiter import Recruiter
from backend.app.models.candidate import Candidate
from backend.app.models.job import Job
from backend.app.models.application import Application
from backend.app.models.resume import Resume
from backend.app.models.interview import Interview
from backend.app.models.interview_feedback import InterviewFeedback
from backend.app.models.evaluation import Evaluation
from backend.app.models.resume_parser import ParsedResume
from backend.app.models.admin import Admin
from backend.app.routes.admin import router as admin_router

# Routes
from backend.app.routes.candidate import router as candidate_router
from backend.app.routes.job import router as job_router
from backend.app.routes.application import router as application_router
from backend.app.routes.resume import router as resume_router
from backend.app.routes.interview import router as interview_router
from backend.app.routes.interview_feedback import router as interview_feedback_router
from backend.app.routes.evaluation import router as evaluation_router
from backend.app.routes.recruiter import router as recruiter_router
from backend.app.routes.resume_parser import router as resume_parsing_router
from backend.app.routes.job_matching import router as job_matching_router
from backend.app.routes.candidate_evaluation import router as candidate_evaluation_router
from backend.app.routes.notification_log import router as notification_log_router
from backend.app.routes.dashboard import router as dashboard_router
from backend.app.routes.auth import router as auth_router
from backend.app.routes.job_recommendations import router as job_recommendations_router
# Create FastAPI application
app = FastAPI(
    title="HireFlow",
    description="AI powered recruitment automation system",
    version="1.0.0"
)


# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://hire-flow-pied-one.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Home endpoint
@app.get("/")
def home():
    return {
        "message": "Welcome to HireFlow!",
        "status": "Running",
        "Project": "AI powered recruitment automation system"
    }


# Health endpoint
@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "Hireflow Backend"
    }


# About endpoint
@app.get("/about")
def about():
    return {
        "project": "HireFlow",
        "purpose": "AI powered recruitment automation system",
        "backend": "FastAPI",
        "database": "MySQL"
    }


# Database health check
@app.get("/db-health")
def db_health(db: Session = Depends(get_db)):
    database = db.execute(
        text("SELECT DATABASE()")
    ).scalar()

    job_count = db.execute(
        text("SELECT COUNT(*) FROM jobs")
    ).scalar()

    jobs = db.execute(
        text("SELECT id, title, status FROM jobs ORDER BY id")
    ).mappings().all()

    return {
        "status": "healthy",
        "database": database,
        "job_count": job_count,
        "jobs": [dict(job) for job in jobs]
    }

# Register all API routers
app.include_router(candidate_router)
app.include_router(job_router)
app.include_router(application_router)
app.include_router(resume_router)
app.include_router(interview_router)
app.include_router(interview_feedback_router)
app.include_router(evaluation_router)
app.include_router(recruiter_router)
app.include_router(resume_parsing_router)
app.include_router(job_matching_router)
app.include_router(candidate_evaluation_router)
app.include_router(notification_log_router)
app.include_router(dashboard_router)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(job_recommendations_router)