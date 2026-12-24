
import os
import logging

import httpx

from dotenv import load_dotenv
from sqlalchemy.orm import Session

from backend.app.models.interview import Interview
from backend.app.models.application import Application
from backend.app.models.candidate import Candidate
from backend.app.models.recruiter import Recruiter
from backend.app.models.job import Job
from backend.app.models.notification_log import NotificationLog


load_dotenv()

logger = logging.getLogger(__name__)


def trigger_interview_workflow(
    interview: Interview,
    db: Session,
    event_type: str
):

    webhook_url = os.getenv(
        "N8N_INTERVIEW_WEBHOOK_URL"
    )

    webhook_secret = os.getenv(
        "N8N_WEBHOOK_SECRET"
    )

    if not webhook_url or not webhook_secret:

        logger.error(
            "n8n webhook configuration is missing"
        )

        return False

    # Retrieve the application

    application = db.get(
        Application,
        interview.application_id
    )

    if not application:
        logger.error("Application not found")
        return False

    # Retrieve the candidate

    candidate = db.get(
        Candidate,
        application.candidate_id
    )

    if not candidate:
        logger.error("Candidate not found")
        return False

    # Retrieve the recruiter

    recruiter = db.get(
        Recruiter,
        interview.recruiter_id
    )

    if not recruiter:
        logger.error("Recruiter not found")
        return False

    # Retrieve the job

    job = db.get(
        Job,
        application.job_id
    )

    if not job:
        logger.error("Job not found")
        return False

    # Generate an event key.
    # Rescheduling uses the new date so separate
    # legitimate reschedules can each be notified.

    if event_type == "interview.rescheduled":

        event_key = (
            f"{interview.id}:{event_type}:"
            f"{interview.interview_date.isoformat()}"
        )

    else:

        event_key = (
            f"{interview.id}:{event_type}"
        )

    # Check whether this exact event was already sent

    notification = db.query(
        NotificationLog
    ).filter(
        NotificationLog.event_key == event_key
    ).first()

    if notification and notification.notification_status == "sent":

        logger.info(
            "Duplicate notification prevented: %s",
            event_key
        )

        return True

    # Create a new log or retry a previously failed event

    if not notification:

        notification = NotificationLog(
            interview_id=interview.id,
            event_type=event_type,
            event_key=event_key,
            notification_status="pending",
            attempts=0
        )

        db.add(notification)

    notification.notification_status = "pending"
    notification.attempts += 1
    notification.response_message = None

    db.commit()
    db.refresh(notification)

    # Construct the webhook payload

    payload = {

        "event": event_type,

        "notification": {
            "id": notification.id,
            "event_key": event_key
        },

        "interview": {

            "id": interview.id,

            "application_id": interview.application_id,

            "interview_round": interview.interview_round,

            "interview_date": (
                interview.interview_date.isoformat()
            ),

            "meeting_link": interview.meeting_link,

            "interview_status": interview.interview_status
        },

        "candidate": {

            "id": candidate.id,

            "full_name": candidate.full_name,

            "email": candidate.email,

            "phone": candidate.phone
        },

        "recruiter": {

            "id": recruiter.id,

            "full_name": recruiter.full_name,

            "email": recruiter.email,

            "company_name": recruiter.company_name
        },

        "job": {

            "id": job.id,

            "title": job.title,

            "department": job.department
        }

    }

    headers = {

        "Content-Type": "application/json",

        "X-HireFlow-Webhook-Secret": webhook_secret

    }

    try:

        response = httpx.post(

            webhook_url,

            json=payload,

            headers=headers,

            timeout=10.0

        )

        response.raise_for_status()

        notification.notification_status = "sent"

        notification.response_message = (
            f"n8n accepted event. HTTP {response.status_code}"
        )

        db.commit()

        logger.info(
            "Interview notification sent: %s",
            event_key
        )

        return True

    except httpx.HTTPError as error:

        notification.notification_status = "failed"

        notification.response_message = str(error)

        db.commit()

        logger.exception(
            "Failed to trigger n8n for interview %s",
            interview.id
        )

        return False
