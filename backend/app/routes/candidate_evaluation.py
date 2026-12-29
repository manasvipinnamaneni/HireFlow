
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.services.candidate_evaluation import (
    fetch_candidate_data,
    generate_candidate_evaluation,
    generate_pdf_report
)
from backend.app.utils.security import get_current_user
from backend.app.utils.permissions import check_application_access

router = APIRouter(
    prefix="/candidate-evaluations",
    tags=["AI Candidate Evaluation & Reports"]
)


# GET COMPLETE CANDIDATE EVALUATION
@router.get("/applications/{application_id}")
def get_candidate_evaluation(
    application_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(
            status_code=403,
            detail="Only recruiters and administrators can view evaluations"
        )

    check_application_access(db, application_id, user)

    data = fetch_candidate_data(application_id, db)

    if not data:
        raise HTTPException(
            status_code=404,
            detail="Application or candidate evaluation data not found"
        )

    return generate_candidate_evaluation(data)


# DOWNLOAD CANDIDATE EVALUATION PDF
@router.get("/applications/{application_id}/report")
def download_candidate_report(
    application_id: int,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    if user.role not in ("admin", "recruiter"):
        raise HTTPException(
            status_code=403,
            detail="Only recruiters and administrators can download evaluation reports"
        )

    # Enforce recruiter ownership of the associated job
    check_application_access(db, application_id, user)

    data = fetch_candidate_data(application_id, db)

    if not data:
        raise HTTPException(
            status_code=404,
            detail="Application or candidate evaluation data not found"
        )

    report = generate_candidate_evaluation(data)

    pdf_buffer = generate_pdf_report(report)

    candidate_name = report["candidate"]["name"] or "candidate"

    safe_name = "".join(
        character
        for character in candidate_name
        if character.isalnum() or character in ("-", "_")
    )

    filename = (
        f"HireFlow_Evaluation_{safe_name}_"
        f"{application_id}.pdf"
    )

    return StreamingResponse(
        pdf_buffer,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"'
        }
    )
