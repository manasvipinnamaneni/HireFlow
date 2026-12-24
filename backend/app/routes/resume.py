
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from pathlib import Path
from io import BytesIO
from uuid import uuid4

from pypdf import PdfReader
from docx import Document

from backend.app.database import get_db
from backend.app.models.resume import Resume
from backend.app.models.candidate import Candidate
from backend.app.models.application import Application
from backend.app.models.job import Job
from backend.app.schemas.resume import ResumeResponse

from backend.app.utils.security import get_current_user
from backend.app.utils.permissions import check_resume_access

router = APIRouter(prefix="/resumes", tags=["Resumes"])

UPLOAD_DIR = Path(__file__).resolve().parents[3] / "uploads" / "resumes"

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_EXTENSIONS = {".pdf", ".docx"}


def extract_text(file_content: bytes, extension: str):

    if extension == ".pdf":
        reader = PdfReader(BytesIO(file_content))

        return "\n".join(
            page.extract_text() or ""
            for page in reader.pages
        )

    elif extension == ".docx":
        document = Document(BytesIO(file_content))

        return "\n".join(
            paragraph.text
            for paragraph in document.paragraphs
        )

    return ""


# Upload resume - candidate only
@router.post(
    "/upload/{candidate_id}",
    response_model=ResumeResponse,
    status_code=201
)
async def upload_resume(
    candidate_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role != "candidate" or user.id != candidate_id:
        raise HTTPException(403, "You can only upload your own resume")

    candidate = db.get(Candidate, candidate_id)

    if not candidate:
        raise HTTPException(404, "Candidate not found")

    extension = Path(file.filename or "").suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, "Only PDF and DOCX files are allowed")

    content = await file.read()

    if not content:
        raise HTTPException(400, "Uploaded file is empty")

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(400, "File size cannot exceed 5 MB")

    try:
        extracted_text = extract_text(content, extension)
    except Exception:
        raise HTTPException(400, "Unable to read the uploaded document")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    unique_filename = f"{uuid4().hex}{extension}"
    file_path = UPLOAD_DIR / unique_filename

    try:
        file_path.write_bytes(content)

        resume = Resume(
            candidate_id=candidate_id,
            file_name=file.filename or unique_filename,
            file_path=str(file_path),
            file_type=extension.lstrip("."),
            extracted_text=extracted_text
        )

        db.add(resume)
        db.commit()
        db.refresh(resume)

        return resume

    except Exception:
        db.rollback()

        if file_path.exists():
            file_path.unlink()

        raise HTTPException(500, "Resume upload failed")


# Get all resumes - admin only
@router.get("/", response_model=list[ResumeResponse])
def get_all_resumes(
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role != "admin":
        raise HTTPException(403, "Only admins can view all resumes")

    return db.query(Resume).all()


# Get resumes by candidate
@router.get(
    "/candidate/{candidate_id}",
    response_model=list[ResumeResponse]
)
def get_candidate_resumes(
    candidate_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    candidate = db.get(Candidate, candidate_id)

    if not candidate:
        raise HTTPException(404, "Candidate not found")

    if user.role == "candidate" and user.id != candidate_id:
        raise HTTPException(403, "You cannot access these resumes")

    query = db.query(Resume).filter(
        Resume.candidate_id == candidate_id
    )

    if user.role == "recruiter":
        application = db.query(Application).join(
            Job, Application.job_id == Job.id
        ).filter(
            Application.candidate_id == candidate_id,
            Job.recruiter_id == user.id
        ).first()

        if not application:
            raise HTTPException(403, "You cannot access these resumes")

    return query.all()


# Get resume by ID
@router.get("/{resume_id}", response_model=ResumeResponse)
def get_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    return check_resume_access(db, resume_id, user)


# Delete resume - candidate owner/admin
@router.delete("/{resume_id}")
def delete_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    resume = db.get(Resume, resume_id)

    if not resume:
        raise HTTPException(404, "Resume not found")

    if user.role == "candidate" and resume.candidate_id != user.id:
        raise HTTPException(403, "You cannot delete this resume")

    if user.role == "recruiter":
        raise HTTPException(403, "Recruiters cannot delete candidate resumes")

    file_path = Path(resume.file_path)

    db.delete(resume)
    db.commit()

    if file_path.exists():
        file_path.unlink()

    return {
        "message": "Resume deleted successfully",
        "resume_id": resume_id
    }
