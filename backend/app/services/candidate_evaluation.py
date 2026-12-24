from io import BytesIO
from decimal import Decimal
from datetime import datetime
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm

from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
    KeepTogether
)

from sqlalchemy.orm import Session

from backend.app.models.candidate import Candidate
from backend.app.models.job import Job
from backend.app.models.application import Application
from backend.app.models.resume import Resume
from backend.app.models.resume_parser import ParsedResume
from backend.app.models.evaluation import Evaluation
from backend.app.models.interview import Interview
from backend.app.models.interview_feedback import InterviewFeedback


# =====================================================
# 1. HELPER FUNCTIONS
# =====================================================

def safe_number(value):

    if value is None:
        return 0.0

    return float(value)


def safe_text(value):

    if value is None:
        return "Not available"

    return str(value)


# =====================================================
# 2. FETCH CANDIDATE EVALUATION DATA
# =====================================================

def fetch_candidate_data(application_id: int, db: Session):

    application = db.query(Application).filter(
        Application.id == application_id
    ).first()

    if not application:

        return None

    candidate = db.query(Candidate).filter(
        Candidate.id == application.candidate_id
    ).first()

    job = db.query(Job).filter(
        Job.id == application.job_id
    ).first()

    if not candidate or not job:

        return None

    # Latest parsed resume

    parsed_resume = (
        db.query(ParsedResume)
        .join(
            Resume,
            ParsedResume.resume_id == Resume.id
        )
        .filter(
            Resume.candidate_id == candidate.id
        )
        .order_by(
            ParsedResume.parsed_at.desc()
        )
        .first()
    )

    # Existing job matching evaluation

    matching_evaluation = db.query(Evaluation).filter(
        Evaluation.application_id == application_id
    ).first()

    # Fetch interviews

    interviews = db.query(Interview).filter(
        Interview.application_id == application_id
    ).all()

    interview_ids = [
        interview.id for interview in interviews
    ]

    # Fetch feedback for all interviews

    feedback_records = []

    if interview_ids:

        feedback_records = db.query(
            InterviewFeedback
        ).filter(
            InterviewFeedback.interview_id.in_(interview_ids)
        ).all()

    return {
        "application": application,
        "candidate": candidate,
        "job": job,
        "parsed_resume": parsed_resume,
        "matching_evaluation": matching_evaluation,
        "interviews": interviews,
        "feedback_records": feedback_records
    }


# =====================================================
# 3. ANALYZE INTERVIEW PERFORMANCE
# =====================================================

def analyze_interviews(feedback_records):

    if not feedback_records:

        return {
            "feedback_available": False,
            "technical_score": None,
            "communication_score": None,
            "problem_solving_score": None,
            "overall_interview_score": None,
            "strengths": [],
            "weaknesses": [],
            "comments": [],
            "recommendations": []
        }

    technical_scores = []

    communication_scores = []

    problem_solving_scores = []

    strengths = []

    weaknesses = []

    comments = []

    recommendations = []

    for feedback in feedback_records:

        if feedback.technical_score is not None:
            technical_scores.append(
                safe_number(feedback.technical_score)
            )

        if feedback.communication_score is not None:
            communication_scores.append(
                safe_number(feedback.communication_score)
            )

        if feedback.problem_solving_score is not None:
            problem_solving_scores.append(
                safe_number(feedback.problem_solving_score)
            )

        if feedback.strengths:
            strengths.append(feedback.strengths)

        if feedback.weaknesses:
            weaknesses.append(feedback.weaknesses)

        if feedback.comments:
            comments.append(feedback.comments)

        if feedback.recommendation:
            recommendations.append(feedback.recommendation)

    def average(values):

        if not values:
            return None

        return round(sum(values) / len(values), 2)

    technical = average(technical_scores)

    communication = average(communication_scores)

    problem_solving = average(problem_solving_scores)

    available_scores = [
        score
        for score in [
            technical,
            communication,
            problem_solving
        ]
        if score is not None
    ]

    overall = average(available_scores)

    return {
        "feedback_available": True,
        "technical_score": technical,
        "communication_score": communication,
        "problem_solving_score": problem_solving,
        "overall_interview_score": overall,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "comments": comments,
        "recommendations": recommendations
    }


# =====================================================
# 4. GENERATE OVERALL CANDIDATE EVALUATION
# =====================================================

def generate_candidate_evaluation(data):

    candidate = data["candidate"]

    job = data["job"]

    parsed_resume = data["parsed_resume"]

    matching = data["matching_evaluation"]

    feedback = analyze_interviews(
        data["feedback_records"]
    )

    # ---------------------------------------------
    # Resume information
    # ---------------------------------------------

    if parsed_resume:

        skills = parsed_resume.skills or []

        education = parsed_resume.education or []

        experience = parsed_resume.experience or []

        projects = parsed_resume.projects or []

        total_experience = safe_number(
            parsed_resume.total_experience_years
        )

    else:

        skills = []

        education = []

        experience = []

        projects = []

        total_experience = 0.0

    # ---------------------------------------------
    # Job matching information
    # ---------------------------------------------

    if matching:

        job_match_score = safe_number(
            matching.match_score
        )

        matched_skills = matching.skills_matched or []

        missing_skills = matching.missing_skills or []

        experience_analysis = (
            matching.experience_analysis
            or "Experience analysis unavailable."
        )

        matching_summary = (
            matching.ai_summary
            or "Matching summary unavailable."
        )

    else:

        job_match_score = None

        matched_skills = []

        missing_skills = []

        experience_analysis = (
            "Job matching has not been performed."
        )

        matching_summary = (
            "Run job matching before generating a complete evaluation."
        )

    # ---------------------------------------------
    # Overall score
    # ---------------------------------------------

    interview_score = feedback["overall_interview_score"]

    if job_match_score is None:

        overall_score = None

    elif interview_score is not None:

        overall_score = (
            job_match_score * 0.60
            + interview_score * 0.40
        )

    else:

        # Provisional score when interview feedback
        # is unavailable.

        overall_score = job_match_score

    if overall_score is None:

        recommendation = "Insufficient Data"

        evaluation_status = "incomplete"

    elif overall_score >= 85:

        recommendation = "Strong Hire"

        evaluation_status = "completed"

    elif overall_score >= 70:

        recommendation = "Hire"

        evaluation_status = "completed"

    elif overall_score >= 50:

        recommendation = "Hold"

        evaluation_status = "completed"

    else:

        recommendation = "No Hire"

        evaluation_status = "completed"

    # ---------------------------------------------
    # Explanation
    # ---------------------------------------------

    if interview_score is None:

        score_explanation = (
            "Provisional evaluation: interview feedback "
            "is not available. The score currently reflects "
            "job compatibility only."
        )

    else:

        score_explanation = (
            "Final evaluation combines job compatibility "
            "(60%) and interview performance (40%)."
        )

    return {
        "candidate": {
            "id": candidate.id,
            "name": candidate.full_name,
            "email": candidate.email,
            "phone": candidate.phone,
            "location": candidate.location
        },

        "job": {
            "id": job.id,
            "title": job.title,
            "department": job.department,
            "location": job.location
        },

        "application": {
            "id": data["application"].id,
            "status": data["application"].application_status,
            "applied_at": data["application"].applied_at
        },

        "resume_analysis": {
            "available": parsed_resume is not None,
            "skills": skills,
            "education": education,
            "experience": experience,
            "projects": projects,
            "total_experience_years": total_experience
        },

        "job_matching": {
            "available": matching is not None,
            "match_score": job_match_score,
            "matched_skills": matched_skills,
            "missing_skills": missing_skills,
            "experience_analysis": experience_analysis,
            "summary": matching_summary
        },

        "interview_analysis": {
            "number_of_interviews": len(data["interviews"]),
            **feedback
        },

        "overall_evaluation": {
            "overall_score": (
                round(overall_score, 2)
                if overall_score is not None
                else None
            ),
            "recommendation": recommendation,
            "status": evaluation_status,
            "score_explanation": score_explanation
        }
    }


# =====================================================
# 5. GENERATE PDF REPORT
# =====================================================

def generate_pdf_report(report):

    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm
    )

    styles = getSampleStyleSheet()

    styles.add(
        ParagraphStyle(
            name="ReportTitle",
            parent=styles["Title"],
            alignment=TA_CENTER,
            fontSize=21,
            leading=27,
            spaceAfter=8
        )
    )

    styles.add(
        ParagraphStyle(
            name="SectionHeading",
            parent=styles["Heading2"],
            fontSize=13,
            leading=18,
            spaceBefore=12,
            spaceAfter=7,
            textColor=colors.HexColor("#263B80")
        )
    )

    styles.add(
        ParagraphStyle(
            name="SmallText",
            parent=styles["BodyText"],
            fontSize=9,
            leading=13
        )
    )

    story = []

    candidate = report["candidate"]

    job = report["job"]

    matching = report["job_matching"]

    interview = report["interview_analysis"]

    overall = report["overall_evaluation"]

    resume = report["resume_analysis"]

    # ---------------------------------------------
    # Title
    # ---------------------------------------------

    story.append(
        Paragraph(
            "HIREFLOW",
            styles["ReportTitle"]
        )
    )

    story.append(
        Paragraph(
            "Candidate Evaluation Report",
            styles["Heading2"]
        )
    )

    story.append(
        Paragraph(
            f"Generated on: {datetime.now().strftime('%d %B %Y, %I:%M %p')}",
            styles["SmallText"]
        )
    )

    story.append(Spacer(1, 15))

    # ---------------------------------------------
    # Candidate details
    # ---------------------------------------------

    story.append(
        Paragraph(
            "1. Candidate Profile",
            styles["SectionHeading"]
        )
    )

    candidate_data = [
        ["Candidate Name", safe_text(candidate["name"])],
        ["Email", safe_text(candidate["email"])],
        ["Phone", safe_text(candidate["phone"])],
        ["Location", safe_text(candidate["location"])],
        ["Applied Job", safe_text(job["title"])],
        ["Application ID", str(report["application"]["id"])],
        ["Application Status", safe_text(report["application"]["status"])]
    ]

    table = Table(
        candidate_data,
        colWidths=[48 * mm, 115 * mm]
    )

    table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#E8ECF8")),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 7),
            ("VALIGN", (0, 0), (-1, -1), "TOP")
        ])
    )

    story.append(table)

    # ---------------------------------------------
    # Overall recommendation
    # ---------------------------------------------

    story.append(
        Paragraph(
            "2. Overall Evaluation",
            styles["SectionHeading"]
        )
    )

    score = overall["overall_score"]

    score_text = (
        f"{score}/100"
        if score is not None
        else "Not available"
    )

    overall_data = [
        ["Overall Score", score_text],
        ["Recommendation", overall["recommendation"]],
        ["Evaluation Status", overall["status"]]
    ]

    table = Table(
        overall_data,
        colWidths=[48 * mm, 115 * mm]
    )

    table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#E8ECF8")),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 7)
        ])
    )

    story.append(table)

    story.append(
        Paragraph(
            escape(overall["score_explanation"]),
            styles["SmallText"]
        )
    )

    # ---------------------------------------------
    # Resume analysis
    # ---------------------------------------------

    story.append(
        Paragraph(
            "3. Resume Analysis",
            styles["SectionHeading"]
        )
    )

    story.append(
        Paragraph(
            f"Resume available: {resume['available']}",
            styles["BodyText"]
        )
    )

    story.append(
        Paragraph(
            f"Total experience: {resume['total_experience_years']} years",
            styles["BodyText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Skills:</b> "
            + escape(", ".join(resume["skills"]) or "Not available"),
            styles["SmallText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Education:</b> "
            + escape(str(resume["education"])),
            styles["SmallText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Experience:</b> "
            + escape(str(resume["experience"])),
            styles["SmallText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Projects:</b> "
            + escape(str(resume["projects"])),
            styles["SmallText"]
        )
    )

    # ---------------------------------------------
    # Job matching
    # ---------------------------------------------

    story.append(
        Paragraph(
            "4. Job Compatibility Analysis",
            styles["SectionHeading"]
        )
    )

    story.append(
        Paragraph(
            f"Job match score: "
            f"{matching['match_score'] if matching['match_score'] is not None else 'Not available'}",
            styles["BodyText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Matched Skills:</b> "
            + escape(", ".join(matching["matched_skills"]) or "None"),
            styles["SmallText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Missing Skills:</b> "
            + escape(", ".join(matching["missing_skills"]) or "None"),
            styles["SmallText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Experience Analysis:</b> "
            + escape(safe_text(matching["experience_analysis"])),
            styles["SmallText"]
        )
    )

    # ---------------------------------------------
    # Interview analysis
    # ---------------------------------------------

    story.append(
        Paragraph(
            "5. Interview Performance",
            styles["SectionHeading"]
        )
    )

    interview_data = [
        ["Parameter", "Score"],
        ["Technical", safe_text(interview["technical_score"])],
        ["Communication", safe_text(interview["communication_score"])],
        ["Problem Solving", safe_text(interview["problem_solving_score"])],
        ["Overall Interview", safe_text(interview["overall_interview_score"])]
    ]

    table = Table(
        interview_data,
        colWidths=[75 * mm, 88 * mm]
    )

    table.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#263B80")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 7)
        ])
    )

    story.append(table)

    for title, key in [
        ("Strengths", "strengths"),
        ("Weaknesses", "weaknesses"),
        ("Interviewer Comments", "comments"),
        ("Interviewer Recommendations", "recommendations")
    ]:

        story.append(
            Paragraph(
                f"<b>{title}:</b>",
                styles["SmallText"]
            )
        )

        values = interview[key]

        if values:

            for value in values:

                story.append(
                    Paragraph(
                        "- " + escape(str(value)),
                        styles["SmallText"]
                    )
                )

        else:

            story.append(
                Paragraph(
                    "Not available",
                    styles["SmallText"]
                )
            )

        story.append(Spacer(1, 4))

    # ---------------------------------------------
    # Final summary
    # ---------------------------------------------

    story.append(
        Paragraph(
            "6. Final Hiring Recommendation",
            styles["SectionHeading"]
        )
    )

    story.append(
        Paragraph(
            f"<b>Recommendation: "
            f"{escape(overall['recommendation'])}</b>",
            styles["Heading3"]
        )
    )

    story.append(
        Paragraph(
            "This report is generated using structured resume "
            "information, job compatibility analysis, and "
            "recorded interview feedback. It is intended to "
            "support recruiter decision-making and should not "
            "replace human review.",
            styles["SmallText"]
        )
    )

    # ---------------------------------------------
    # Footer
    # ---------------------------------------------

    def add_footer(canvas, doc):

        canvas.saveState()

        canvas.setFont("Helvetica", 8)

        canvas.setFillColor(colors.grey)

        canvas.drawString(
            18 * mm,
            10 * mm,
            "HireFlow - Recruitment Intelligence Platform"
        )

        canvas.drawRightString(
            A4[0] - 18 * mm,
            10 * mm,
            f"Page {doc.page}"
        )

        canvas.restoreState()

    document.build(
        story,
        onFirstPage=add_footer,
        onLaterPages=add_footer
    )

    buffer.seek(0)

    return buffer