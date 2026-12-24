from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.database import get_db

from backend.app.models.job import Job
from backend.app.models.application import Application
from backend.app.models.candidate import Candidate
from backend.app.models.resume import Resume
from backend.app.models.resume_parser import ParsedResume
from backend.app.models.evaluation import Evaluation

from backend.app.services.job_matching import evaluate_candidate


router = APIRouter(
    prefix="/job-matching",
    tags=["AI Job Matching & Candidate Ranking"]
)


# --------------------------------------------------
# 1. Run matching for all applicants of a job
# --------------------------------------------------

@router.post("/jobs/{job_id}/run")
def run_job_matching(
    job_id: int,
    db: Session = Depends(get_db)
):

    job = db.query(Job).filter(
        Job.id == job_id
    ).first()

    if not job:

        raise HTTPException(
            status_code=404,
            detail="Job not found"
        )

    applications = db.query(Application).filter(
        Application.job_id == job_id
    ).all()

    if not applications:

        raise HTTPException(
            status_code=404,
            detail="No applications found for this job"
        )

    results = []

    skipped = []

    for application in applications:

        candidate = db.query(Candidate).filter(
            Candidate.id == application.candidate_id
        ).first()

        # Get the latest parsed resume for the candidate

        parsed_resume = (
            db.query(ParsedResume)
            .join(
                Resume,
                ParsedResume.resume_id == Resume.id
            )
            .filter(
                Resume.candidate_id == application.candidate_id
            )
            .order_by(ParsedResume.parsed_at.desc())
            .first()
        )

        if not parsed_resume:

            skipped.append({
                "application_id": application.id,
                "candidate_id": application.candidate_id,
                "candidate_name": (
                    candidate.full_name if candidate else None
                ),
                "reason": "No parsed resume found"
            })

            continue

        evaluation_result = evaluate_candidate(
            job,
            parsed_resume
        )

        # Check whether an evaluation already exists

        evaluation = db.query(Evaluation).filter(
            Evaluation.application_id == application.id
        ).first()

        if evaluation:

            evaluation.match_score = evaluation_result["match_score"]

            evaluation.skills_matched = (
                evaluation_result["skills_matched"]
            )

            evaluation.missing_skills = (
                evaluation_result["missing_skills"]
            )

            evaluation.experience_analysis = (
                evaluation_result["experience_analysis"]
            )

            evaluation.ai_summary = (
                evaluation_result["ai_summary"]
            )

            evaluation.evaluation_status = "completed"

        else:

            evaluation = Evaluation(
                application_id=application.id,
                match_score=evaluation_result["match_score"],
                skills_matched=evaluation_result["skills_matched"],
                missing_skills=evaluation_result["missing_skills"],
                experience_analysis=evaluation_result["experience_analysis"],
                ai_summary=evaluation_result["ai_summary"],
                evaluation_status="completed"
            )

            db.add(evaluation)

        results.append({
            "application_id": application.id,
            "candidate_id": application.candidate_id,
            "candidate_name": (
                candidate.full_name if candidate else None
            ),
            **evaluation_result
        })

    db.commit()

    results.sort(
        key=lambda item: item["match_score"],
        reverse=True
    )

    for index, result in enumerate(results):

        result["rank"] = index + 1

    return {
        "job_id": job_id,
        "job_title": job.title,
        "total_applications": len(applications),
        "successfully_evaluated": len(results),
        "skipped_candidates": len(skipped),
        "rankings": results,
        "skipped": skipped
    }


# --------------------------------------------------
# 2. Get ranked candidates for a job
# --------------------------------------------------

@router.get("/jobs/{job_id}/rankings")
def get_job_rankings(
    job_id: int,
    db: Session = Depends(get_db)
):

    job = db.query(Job).filter(
        Job.id == job_id
    ).first()

    if not job:

        raise HTTPException(
            status_code=404,
            detail="Job not found"
        )

    records = (
        db.query(Application, Evaluation, Candidate)
        .join(
            Evaluation,
            Evaluation.application_id == Application.id
        )
        .join(
            Candidate,
            Candidate.id == Application.candidate_id
        )
        .filter(
            Application.job_id == job_id,
            Evaluation.evaluation_status == "completed"
        )
        .order_by(Evaluation.match_score.desc())
        .all()
    )

    rankings = []

    for rank, (application, evaluation, candidate) in enumerate(
        records,
        start=1
    ):

        rankings.append({
            "rank": rank,
            "application_id": application.id,
            "candidate_id": candidate.id,
            "candidate_name": candidate.full_name,
            "candidate_email": candidate.email,
            "match_score": float(evaluation.match_score or 0),
            "skills_matched": evaluation.skills_matched,
            "missing_skills": evaluation.missing_skills,
            "experience_analysis": evaluation.experience_analysis,
            "ai_summary": evaluation.ai_summary
        })

    return {
        "job_id": job.id,
        "job_title": job.title,
        "total_ranked_candidates": len(rankings),
        "rankings": rankings
    }


# --------------------------------------------------
# 3. Get matching result for an application
# --------------------------------------------------

@router.get("/applications/{application_id}")
def get_application_match(
    application_id: int,
    db: Session = Depends(get_db)
):

    application = db.query(Application).filter(
        Application.id == application_id
    ).first()

    if not application:

        raise HTTPException(
            status_code=404,
            detail="Application not found"
        )

    evaluation = db.query(Evaluation).filter(
        Evaluation.application_id == application_id
    ).first()

    if not evaluation:

        raise HTTPException(
            status_code=404,
            detail="Matching evaluation not found. Run job matching first."
        )

    candidate = db.query(Candidate).filter(
        Candidate.id == application.candidate_id
    ).first()

    job = db.query(Job).filter(
        Job.id == application.job_id
    ).first()

    return {
        "application_id": application.id,
        "candidate_name": candidate.full_name if candidate else None,
        "job_title": job.title if job else None,
        "match_score": float(evaluation.match_score or 0),
        "skills_matched": evaluation.skills_matched,
        "missing_skills": evaluation.missing_skills,
        "experience_analysis": evaluation.experience_analysis,
        "ai_summary": evaluation.ai_summary,
        "evaluation_status": evaluation.evaluation_status,
        "evaluated_at": evaluation.evaluated_at
    }