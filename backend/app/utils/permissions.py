
from fastapi import HTTPException
from sqlalchemy.orm import Session

from backend.app.models.job import Job
from backend.app.models.application import Application
from backend.app.models.resume import Resume
from backend.app.models.interview import Interview
from backend.app.models.evaluation import Evaluation
from backend.app.models.interview_feedback import InterviewFeedback
from backend.app.models.notification_log import NotificationLog
from backend.app.models.candidate import Candidate


def check_job_access(db: Session, job_id: int, user):

    job = db.get(Job, job_id)

    if not job:
        raise HTTPException(404, "Job not found")

    if user.role == "recruiter" and job.recruiter_id != user.id:
        raise HTTPException(403, "You cannot access this job")

    return job


def check_application_access(db: Session, application_id: int, user):

    application = db.get(Application, application_id)

    if not application:
        raise HTTPException(404, "Application not found")

    if user.role == "candidate":
        if application.candidate_id != user.id:
            raise HTTPException(403, "You cannot access this application")

    elif user.role == "recruiter":
        check_job_access(db, application.job_id, user)

    return application


def check_resume_access(db: Session, resume_id: int, user):

    resume = db.get(Resume, resume_id)

    if not resume:
        raise HTTPException(404, "Resume not found")

    if user.role == "candidate" and resume.candidate_id != user.id:
        raise HTTPException(403, "You cannot access this resume")

    if user.role == "recruiter":
        candidate_applications = db.query(Application).join(
            Job, Application.job_id == Job.id
        ).filter(
            Application.candidate_id == resume.candidate_id,
            Job.recruiter_id == user.id
        ).first()

        if not candidate_applications:
            raise HTTPException(403, "You cannot access this resume")

    return resume


def check_interview_access(db: Session, interview_id: int, user):

    interview = db.get(Interview, interview_id)

    if not interview:
        raise HTTPException(404, "Interview not found")

    if user.role == "recruiter" and interview.recruiter_id != user.id:
        raise HTTPException(403, "You cannot access this interview")

    if user.role == "candidate":
        application = db.get(Application, interview.application_id)

        if not application or application.candidate_id != user.id:
            raise HTTPException(403, "You cannot access this interview")

    return interview


def check_evaluation_access(db: Session, evaluation_id: int, user):

    evaluation = db.get(Evaluation, evaluation_id)

    if not evaluation:
        raise HTTPException(404, "Evaluation not found")

    check_application_access(db, evaluation.application_id, user)

    if user.role == "candidate":
        raise HTTPException(403, "Candidates cannot access evaluations")

    return evaluation


def check_feedback_access(db: Session, feedback_id: int, user):

    feedback = db.get(InterviewFeedback, feedback_id)

    if not feedback:
        raise HTTPException(404, "Feedback not found")

    check_interview_access(db, feedback.interview_id, user)

    if user.role == "candidate":
        raise HTTPException(403, "Candidates cannot access interview feedback")

    return feedback


def check_notification_access(db: Session, log_id: int, user):

    log = db.get(NotificationLog, log_id)

    if not log:
        raise HTTPException(404, "Notification log not found")

    check_interview_access(db, log.interview_id, user)

    if user.role == "candidate":
        raise HTTPException(403, "Candidates cannot access notification logs")

    return log
