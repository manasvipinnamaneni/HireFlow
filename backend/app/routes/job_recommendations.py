
from types import SimpleNamespace

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.utils.security import get_current_user

from backend.app.models.candidate import Candidate
from backend.app.models.job import Job
from backend.app.models.resume import Resume
from backend.app.models.resume_parser import ParsedResume

from backend.app.services.job_matching import evaluate_candidate


router = APIRouter(
    prefix="/job-recommendations",
    tags=["AI Job Recommendations"]
)


def safe_list(value):
    """Convert JSON/list values into a consistent list."""
    if value is None:
        return []

    if isinstance(value, list):
        return value

    if isinstance(value, dict):
        return [value]

    return [value] if isinstance(value, str) and value.strip() else []


def merge_unique(first, second):
    """Merge profile and resume data without duplicate entries."""
    result = []
    seen = set()

    for item in safe_list(first) + safe_list(second):
        if isinstance(item, dict):
            key = str(sorted(item.items())).lower()
        else:
            key = str(item).strip().lower()

        if key and key not in seen:
            seen.add(key)
            result.append(item)

    return result


def build_candidate_resume(candidate, parsed_resume):
    """
    Combine candidate profile and parsed resume information.
    Profile information remains available when no parsed resume exists.
    """

    candidate_skills = safe_list(candidate.skills)
    resume_skills = safe_list(
        getattr(parsed_resume, "skills", None)
    )

    skills = merge_unique(candidate_skills, resume_skills)

    education = merge_unique(
        candidate.education,
        getattr(parsed_resume, "education", None)
    )

    experience = merge_unique(
        candidate.experience,
        getattr(parsed_resume, "experience", None)
    )

    projects = merge_unique(
        candidate.projects,
        getattr(parsed_resume, "projects", None)
    )

    certifications = merge_unique(
        candidate.certifications,
        getattr(parsed_resume, "certifications", None)
    )

    profile_years = float(
        getattr(candidate, "total_experience_years", 0) or 0
    )

    parsed_years = float(
        getattr(parsed_resume, "total_experience_years", 0) or 0
    )

    total_experience = max(profile_years, parsed_years)

    return SimpleNamespace(
        full_name=candidate.full_name,
        skills=skills,
        education=education,
        experience=experience,
        projects=projects,
        certifications=certifications,
        total_experience_years=total_experience,
    )


@router.get("/me")
def get_my_job_recommendations(
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    """
    Recommend open jobs to the currently authenticated candidate.
    """

    if user.role.lower() != "candidate":
        raise HTTPException(
            status_code=403,
            detail="Only candidates can access job recommendations."
        )

    candidate = (
        db.query(Candidate)
        .filter(Candidate.id == user.id)
        .first()
    )

    if not candidate:
        raise HTTPException(
            status_code=404,
            detail="Candidate profile not found."
        )

    # Retrieve the latest parsed resume, if available.
    parsed_resume = (
        db.query(ParsedResume)
        .join(
            Resume,
            ParsedResume.resume_id == Resume.id
        )
        .filter(
            Resume.candidate_id == candidate.id
        )
        .order_by(ParsedResume.parsed_at.desc())
        .first()
    )

    candidate_resume = build_candidate_resume(
        candidate,
        parsed_resume
    )

    # Only recommend jobs currently accepting applications.
    open_jobs = (
        db.query(Job)
        .filter(Job.status == "open")
        .order_by(Job.created_at.desc())
        .all()
    )

    recommendations = []

    for job in open_jobs:

        try:
            result = evaluate_candidate(
                job,
                candidate_resume
            )

            recommendations.append({
                "job_id": job.id,
                "title": job.title,
                "department": job.department,
                "location": job.location,
                "employment_type": job.employment_type,
                "description": job.description,
                "required_skills": job.required_skills or [],
                "experience_min": float(job.experience_min or 0),
                "experience_max": (
                    float(job.experience_max)
                    if job.experience_max is not None
                    else None
                ),
                "match_score": result["match_score"],
                "skills_matched": result["skills_matched"],
                "missing_skills": result["missing_skills"],
                "experience_analysis": result["experience_analysis"],
                "ai_summary": result["ai_summary"],
                "recommendation": (
                    "Excellent Match"
                    if result["match_score"] >= 85
                    else "Good Match"
                    if result["match_score"] >= 70
                    else "Moderate Match"
                    if result["match_score"] >= 50
                    else "Low Match"
                )
            })

        except Exception:
            # One malformed job should not prevent other
            # recommendations from being returned.
            continue

    recommendations.sort(
        key=lambda item: item["match_score"],
        reverse=True
    )

    return {
        "candidate_id": candidate.id,
        "candidate_name": candidate.full_name,
        "resume_available": parsed_resume is not None,
        "total_jobs_analyzed": len(open_jobs),
        "total_recommendations": len(recommendations),
        "recommendations": recommendations
    }
