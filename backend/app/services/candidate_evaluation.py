
from io import BytesIO
from datetime import datetime
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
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

from backend.app.services.job_matching import evaluate_candidate


# =====================================================
# 1. HELPER FUNCTIONS
# =====================================================

def safe_number(value):
    if value is None:
        return 0.0

    return float(value)


def safe_text(value):
    if value is None or value == "":
        return "Not available"

    return str(value)


def as_list(value):
    if value is None:
        return []

    if isinstance(value, list):
        return value

    if isinstance(value, str):
        return [value]

    return []


def clean_skills(skills):
    result = []

    for skill in as_list(skills):
        if isinstance(skill, str) and skill.strip():
            result.append(skill.strip())

    return result


def unique_items(items):
    result = []
    seen = set()

    for item in items:
        if not item:
            continue

        value = str(item).strip()

        if value and value.lower() not in seen:
            seen.add(value.lower())
            result.append(value)

    return result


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

    matching_evaluation = db.query(Evaluation).filter(
        Evaluation.application_id == application_id
    ).first()

    interviews = db.query(Interview).filter(
        Interview.application_id == application_id
    ).all()

    interview_ids = [
        interview.id for interview in interviews
    ]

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
        score for score in [
            technical,
            communication,
            problem_solving
        ]
        if score is not None
    ]

    return {
        "feedback_available": True,
        "technical_score": technical,
        "communication_score": communication,
        "problem_solving_score": problem_solving,
        "overall_interview_score": average(available_scores),
        "strengths": strengths,
        "weaknesses": weaknesses,
        "comments": comments,
        "recommendations": recommendations
    }


# =====================================================
# 4. GENERATE CANDIDATE EVALUATION
# =====================================================

def generate_candidate_evaluation(data):

    candidate = data["candidate"]
    job = data["job"]
    parsed_resume = data["parsed_resume"]

    feedback = analyze_interviews(
        data["feedback_records"]
    )

    # ---------------------------------------------
    # Resume information
    # ---------------------------------------------

    if parsed_resume:

        skills = clean_skills(
            parsed_resume.skills
        )

        education = as_list(
            parsed_resume.education
        )

        experience = as_list(
            parsed_resume.experience
        )

        projects = as_list(
            parsed_resume.projects
        )

        total_experience = safe_number(
            parsed_resume.total_experience_years
        )

    else:

        skills = clean_skills(
            getattr(candidate, "skills", [])
        )

        education = as_list(
            getattr(candidate, "education", [])
        )

        experience = as_list(
            getattr(candidate, "experience", [])
        )

        projects = as_list(
            getattr(candidate, "projects", [])
        )

        total_experience = 0.0

    # ---------------------------------------------
    # ACTUAL JOB MATCHING
    # ---------------------------------------------
    # Previously this code only read an existing
    # Evaluation record.
    #
    # Now it calculates the match directly from
    # the current resume and job information.

    matching_result = None

    if parsed_resume:

        matching_result = evaluate_candidate(
            job,
            parsed_resume
        )

    # Use database evaluation only as fallback
    # when automatic calculation cannot run.

    matching = data.get("matching_evaluation")

    if matching_result:

        job_match_score = safe_number(
            matching_result["match_score"]
        )

        matched_skills = matching_result[
            "skills_matched"
        ]

        missing_skills = matching_result[
            "missing_skills"
        ]

        experience_analysis = matching_result[
            "experience_analysis"
        ]

        matching_summary = matching_result[
            "ai_summary"
        ]

    elif matching:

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
            "Resume parsing or job matching is unavailable."
        )

        matching_summary = (
            "A complete compatibility calculation could not be performed."
        )

    # ---------------------------------------------
    # Candidate strengths and improvement areas
    # ---------------------------------------------

    strengths = []

    improvement_areas = []

    matched_skills = unique_items(matched_skills)
    missing_skills = unique_items(missing_skills)

    if matched_skills:

        strengths.append(
            "Demonstrates relevant technical skills: "
            + ", ".join(matched_skills)
        )

    if projects:

        strengths.append(
            f"Has {len(projects)} documented project or project entries."
        )

    if education:

        strengths.append(
            "Educational background is available for recruiter review."
        )

    if total_experience > 0:

        strengths.append(
            f"Resume parser detected {total_experience} years of experience."
        )

    if missing_skills:

        improvement_areas.append(
            "Required skills not identified in the parsed resume: "
            + ", ".join(missing_skills)
        )

    minimum_experience = safe_number(
        getattr(job, "experience_min", 0)
    )

    maximum_experience = getattr(
        job, "experience_max", None
    )

    if total_experience < minimum_experience:

        improvement_areas.append(
            f"Detected experience of {total_experience} years "
            f"is below the minimum requirement of "
            f"{minimum_experience} years."
        )

    if not experience:

        improvement_areas.append(
            "Detailed professional employment history is not available."
        )

    # ---------------------------------------------
    # Overall evaluation
    # ---------------------------------------------

    interview_score = feedback[
        "overall_interview_score"
    ]

    if job_match_score is not None:

        if interview_score is not None:

            overall_score = (
                job_match_score * 0.60
                + interview_score * 0.40
            )

        else:

            overall_score = job_match_score

    else:

        overall_score = None

    if overall_score is None:

        recommendation = "Insufficient Data"
        evaluation_status = "incomplete"

        conclusion = (
            "A reliable hiring recommendation cannot be generated "
            "because the resume-based job compatibility calculation "
            "is unavailable."
        )

    elif overall_score >= 85:

        recommendation = "Strongly Recommended"
        evaluation_status = "completed"

        conclusion = (
            "The candidate demonstrates strong compatibility "
            "with the job requirements. The available resume "
            "evidence supports progressing the candidate to "
            "the next recruitment stage."
        )

    elif overall_score >= 70:

        recommendation = "Recommended"
        evaluation_status = "completed"

        conclusion = (
            "The candidate demonstrates good compatibility "
            "with the role. The recruiter should consider "
            "shortlisting the candidate and validating "
            "technical capabilities during the interview."
        )

    elif overall_score >= 50:

        recommendation = "Consider"
        evaluation_status = "completed"

        conclusion = (
            "The candidate demonstrates partial compatibility "
            "with the role. Review the missing skills and "
            "validate relevant experience before proceeding."
        )

    else:

        recommendation = "Not Recommended"
        evaluation_status = "completed"

        conclusion = (
            "The available resume evidence indicates limited "
            "compatibility with the specified job requirements. "
            "The recruiter should review the identified gaps "
            "before making a decision."
        )

    # ---------------------------------------------
    # Score explanation
    # ---------------------------------------------

    if interview_score is None:

        score_explanation = (
            "This is a provisional resume-based evaluation. "
            "The score reflects job compatibility calculated "
            "from skills, experience and resume relevance. "
            "Interview performance has not yet been included."
        )

    else:

        score_explanation = (
            "The overall score combines job compatibility "
            "(60%) and interview performance (40%)."
        )

    if job_match_score is not None and interview_score is None:

        score_explanation += (
            f" Resume-based compatibility score: "
            f"{round(job_match_score, 2)}/100."
        )

    # ---------------------------------------------
    # Return complete report data
    # ---------------------------------------------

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
            "location": job.location,
            "description": getattr(job, "description", ""),
            "required_skills": getattr(
                job, "required_skills", []
            ),
            "experience_min": getattr(
                job, "experience_min", 0
            ),
            "experience_max": getattr(
                job, "experience_max", None
            )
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
            "available": job_match_score is not None,
            "match_score": job_match_score,
            "matched_skills": matched_skills,
            "missing_skills": missing_skills,
            "experience_analysis": experience_analysis,
            "summary": matching_summary
        },

        "candidate_insights": {
            "strengths": strengths,
            "improvement_areas": improvement_areas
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
            "score_explanation": score_explanation,
            "conclusion": conclusion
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
    insights = report["candidate_insights"]

    def add_paragraph(value, style="SmallText"):
        story.append(
            Paragraph(
                escape(str(value)).replace("\n", "<br/>"),
                styles[style]
            )
        )

    def add_bullet_section(title, items):

        story.append(
            Paragraph(
                f"<b>{escape(title)}:</b>",
                styles["SmallText"]
            )
        )

        if items:

            for item in items:

                add_paragraph("• " + str(item))

        else:

            add_paragraph("No information available.")

        story.append(Spacer(1, 4))

    # Title

    story.append(
        Paragraph("HIREFLOW", styles["ReportTitle"])
    )

    story.append(
        Paragraph(
            "Candidate Evaluation Report",
            styles["Heading2"]
        )
    )

    add_paragraph(
        f"Generated on: {datetime.now().strftime('%d %B %Y, %I:%M %p')}"
    )

    story.append(Spacer(1, 15))

    # Candidate profile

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

    # Overall evaluation

    story.append(
        Paragraph(
            "2. Overall Evaluation",
            styles["SectionHeading"]
        )
    )

    score = overall["overall_score"]

    overall_data = [
        [
            "Overall Score",
            f"{score}/100" if score is not None else "Not available"
        ],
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

    add_paragraph(overall["score_explanation"])

    # Resume analysis

    story.append(
        Paragraph(
            "3. Resume Analysis",
            styles["SectionHeading"]
        )
    )

    add_paragraph(
        f"Resume available: {resume['available']}"
    )

    add_paragraph(
        f"Total experience: {resume['total_experience_years']} years"
    )

    add_paragraph(
        "Skills: " + ", ".join(resume["skills"])
    )

    add_bullet_section("Education", resume["education"])
    add_bullet_section("Experience", resume["experience"])
    add_bullet_section("Projects", resume["projects"])

    # Job compatibility

    story.append(
        Paragraph(
            "4. Job Compatibility Analysis",
            styles["SectionHeading"]
        )
    )

    match_score = matching["match_score"]

    add_paragraph(
        "Job match score: "
        + (
            f"{match_score}/100"
            if match_score is not None
            else "Not available"
        )
    )

    add_paragraph(
        "Matched skills: "
        + ", ".join(matching["matched_skills"])
    )

    add_paragraph(
        "Missing skills: "
        + ", ".join(matching["missing_skills"])
    )

    add_paragraph(
        "Experience analysis: "
        + matching["experience_analysis"]
    )

    add_paragraph(
        "Matching summary: "
        + matching["summary"]
    )

    # Candidate insights

    story.append(
        Paragraph(
            "5. Candidate Strengths and Improvement Areas",
            styles["SectionHeading"]
        )
    )

    add_bullet_section(
        "Strengths",
        insights["strengths"]
    )

    add_bullet_section(
        "Areas requiring attention",
        insights["improvement_areas"]
    )

    # Interview performance

    story.append(
        Paragraph(
            "6. Interview Performance",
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

    if not interview["feedback_available"]:

        add_paragraph(
            "Interview feedback has not yet been recorded. "
            "Interview scoring is pending and has not reduced "
            "the provisional resume-based score."
        )

    else:

        add_bullet_section(
            "Interview strengths",
            interview["strengths"]
        )

        add_bullet_section(
            "Interview weaknesses",
            interview["weaknesses"]
        )

        add_bullet_section(
            "Interviewer comments",
            interview["comments"]
        )

        add_bullet_section(
            "Interviewer recommendations",
            interview["recommendations"]
        )

    # Final recommendation

    story.append(
        Paragraph(
            "7. Final Hiring Recommendation",
            styles["SectionHeading"]
        )
    )

    add_paragraph(
        "Recommendation: " + overall["recommendation"],
        "Heading3"
    )

    add_paragraph(
        "Evaluation conclusion: "
        + overall["conclusion"]
    )

    add_paragraph(
        "This is a decision-support assessment based on "
        "available structured candidate and job information. "
        "The recruiter must validate the resume details, "
        "experience and technical capabilities before making "
        "a final hiring decision."
    )

    # Footer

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
