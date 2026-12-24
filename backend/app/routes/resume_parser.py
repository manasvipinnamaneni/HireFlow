from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models.resume import Resume
from backend.app.models.resume_parser import ParsedResume
from backend.app.models.application import Application
from backend.app.models.candidate import Candidate
from backend.app.models.job import Job
from backend.app.schemas.resume_parser import ParsedResumeResponse
from backend.app.services.resume_parser import parse_resume
from backend.app.utils.security import get_current_user
from backend.app.utils.permissions import check_resume_access

router = APIRouter(prefix="/resume-parsing", tags=["AI Resume Parsing"])


def _normalise_skill(value: str) -> str:
    return " ".join(str(value).strip().lower().replace(".", " ").replace("-", " ").split())


def _parse_and_store(db: Session, resume: Resume) -> ParsedResume:
    if not resume.extracted_text or not resume.extracted_text.strip():
        raise HTTPException(400, f"Resume {resume.id} does not contain extractable text")
    parsed_data = parse_resume(resume.extracted_text)
    record = db.query(ParsedResume).filter(ParsedResume.resume_id == resume.id).first()
    if record:
        for key, value in parsed_data.items():
            setattr(record, key, value)
    else:
        record = ParsedResume(resume_id=resume.id, **parsed_data)
        db.add(record)
    db.flush()
    return record


def _ensure_parser_access(resume: Resume, db: Session, user):
    if user.role == "admin":
        return
    if user.role != "recruiter":
        raise HTTPException(403, "Recruiter or admin access required")
    owns_application = (
        db.query(Application.id)
        .join(Job, Application.job_id == Job.id)
        .filter(Application.candidate_id == resume.candidate_id, Job.recruiter_id == user.id)
        .first()
    )
    if not owns_application:
        raise HTTPException(403, "You can only parse resumes of candidates who applied to your jobs")


@router.post("/{resume_id}/parse", response_model=ParsedResumeResponse)
def parse_uploaded_resume(resume_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    resume = db.get(Resume, resume_id)
    if not resume:
        raise HTTPException(404, "Resume not found")
    _ensure_parser_access(resume, db, user)
    try:
        record = _parse_and_store(db, resume)
        db.commit()
        db.refresh(record)
        return record
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(500, "Resume parsing failed") from exc


@router.get("/{resume_id}", response_model=ParsedResumeResponse)
def get_parsed_resume(resume_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    resume = db.get(Resume, resume_id)
    if not resume:
        raise HTTPException(404, "Resume not found")
    _ensure_parser_access(resume, db, user)
    record = db.query(ParsedResume).filter(ParsedResume.resume_id == resume_id).first()
    if not record:
        raise HTTPException(404, "Parsed resume not found")
    return record


@router.get("/", response_model=list[ParsedResumeResponse])
def get_all_parsed_resumes(db: Session = Depends(get_db), user=Depends(get_current_user)):
    if user.role != "admin":
        raise HTTPException(403, "Admin access required")
    return db.query(ParsedResume).all()


@router.get("/jobs/{job_id}/ranked")
def rank_applicants_for_job(job_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    if user.role != "recruiter":
        raise HTTPException(403, "Recruiter access required")

    job = db.get(Job, job_id)
    if not job or job.recruiter_id != user.id:
        raise HTTPException(404, "Job not found")

    required_skills = list(dict.fromkeys(
        str(skill).strip() for skill in (job.required_skills or []) if str(skill).strip()
    ))
    if not required_skills:
        raise HTTPException(400, "Add required skills to this job before ranking applicants")

    rows = (
        db.query(Application, Candidate)
        .join(Candidate, Application.candidate_id == Candidate.id)
        .filter(Application.job_id == job_id)
        .order_by(Application.applied_at.desc())
        .all()
    )

    ranked = []
    for application, candidate in rows:
        resumes = (
            db.query(Resume)
            .filter(Resume.candidate_id == candidate.id)
            .order_by(Resume.uploaded_at.desc(), Resume.id.desc())
            .all()
        )
        resume_history = []
        best_resume_data = None
        candidate_skills = list(candidate.skills or [])

        for resume in resumes:
            parsed = db.query(ParsedResume).filter(ParsedResume.resume_id == resume.id).first()
            parse_error = None
            if not parsed:
                try:
                    parsed = _parse_and_store(db, resume)
                except HTTPException as exc:
                    parse_error = str(exc.detail)
                except Exception:
                    parse_error = "Resume parsing failed; try parsing this file again."
            resume_skills = list(parsed.skills or []) if parsed else []
            lookup = {_normalise_skill(skill) for skill in resume_skills if skill}
            matched = [skill for skill in required_skills if _normalise_skill(skill) in lookup]
            missing = [skill for skill in required_skills if _normalise_skill(skill) not in lookup]
            score = round((len(matched) / len(required_skills)) * 100, 1)
            item = {
                "resume_id": resume.id,
                "file_name": resume.file_name,
                "uploaded_at": resume.uploaded_at,
                "parsed": parsed is not None,
                "parse_error": parse_error,
                "skills": resume_skills,
                "matched_skills": matched,
                "missing_skills": missing,
                "match_percentage": score,
                "total_experience_years": float(parsed.total_experience_years or 0) if parsed else 0,
            }
            resume_history.append(item)
            if best_resume_data is None or score > best_resume_data["match_percentage"]:
                best_resume_data = {**item, "education": parsed.education if parsed else [],
                                    "experience": parsed.experience if parsed else [],
                                    "projects": parsed.projects if parsed else []}

        if best_resume_data:
            selected = best_resume_data
            candidate_skills = selected["skills"]
        else:
            lookup = {_normalise_skill(skill) for skill in candidate_skills if skill}
            matched = [skill for skill in required_skills if _normalise_skill(skill) in lookup]
            missing = [skill for skill in required_skills if _normalise_skill(skill) not in lookup]
            selected = {
                "resume_id": None, "file_name": None, "parsed": False,
                "parse_error": None, "skills": candidate_skills,
                "matched_skills": matched, "missing_skills": missing,
                "match_percentage": round((len(matched) / len(required_skills)) * 100, 1),
                "total_experience_years": 0, "education": candidate.education or [],
                "experience": candidate.experience or [], "projects": candidate.projects or [],
            }

        ranked.append({
            "application_id": application.id,
            "candidate_id": candidate.id,
            "candidate_name": candidate.full_name,
            "candidate_email": candidate.email,
            "candidate_location": candidate.location,
            "application_status": application.application_status,
            "applied_at": application.applied_at,
            "resume_id": selected["resume_id"],
            "resume_file_name": selected["file_name"],
            "parsed": selected["parsed"],
            "parse_error": selected["parse_error"],
            "skills": selected["skills"],
            "matched_skills": selected["matched_skills"],
            "missing_skills": selected["missing_skills"],
            "match_percentage": selected["match_percentage"],
            "total_experience_years": selected["total_experience_years"],
            "education": selected["education"],
            "experience": selected["experience"],
            "projects": selected["projects"],
            "resume_history": resume_history,
        })

    db.commit()
    ranked.sort(key=lambda item: (item["match_percentage"], item["total_experience_years"], item["applied_at"].isoformat() if item["applied_at"] else ""), reverse=True)
    return {
        "job_id": job.id,
        "job_title": job.title,
        "required_skills": required_skills,
        "total_applicants": len(ranked),
        "ranked_candidates": ranked,
        "scoring_method": "Best resume skill match: matched required skills / total required skills × 100",
    }
