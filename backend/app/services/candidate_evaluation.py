
import json
import re
from io import BytesIO
from datetime import datetime
from decimal import Decimal

from sqlalchemy.orm import Session

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import (
    getSampleStyleSheet,
    ParagraphStyle,
)
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
    PageBreak,
    KeepTogether,
)

from backend.app.models.candidate import Candidate
from backend.app.models.job import Job
from backend.app.models.application import Application
from backend.app.models.resume import Resume
from backend.app.models.resume_parser import ParsedResume
from backend.app.models.evaluation import Evaluation
from backend.app.models.interview import Interview
from backend.app.models.interview_feedback import InterviewFeedback


# ---------------------------------------------------------
# GENERAL HELPERS
# ---------------------------------------------------------

def safe_get(obj, field, default=None):
    if obj is None:
        return default

    value = getattr(obj, field, default)

    return default if value is None else value


def clean_text(value):
    if value is None:
        return ""

    if isinstance(value, Decimal):
        return str(float(value))

    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)

    return str(value).strip()


def parse_data(value):
    """
    Handles JSON strings, dictionaries and lists.
    Returns an empty list when data is unavailable.
    """

    if value is None:
        return []

    if isinstance(value, (list, dict)):
        return value

    if isinstance(value, str):
        value = value.strip()

        if not value:
            return []

        try:
            parsed = json.loads(value)

            if isinstance(parsed, (list, dict)):
                return parsed

        except (ValueError, TypeError):
            pass

        return [value]

    return []


def as_list(value):
    parsed = parse_data(value)

    if isinstance(parsed, list):
        return parsed

    if isinstance(parsed, dict):
        return [parsed]

    return []


def display_value(value, fallback="Not provided"):
    if value is None:
        return fallback

    if isinstance(value, (list, dict)):
        if not value:
            return fallback

        return clean_text(value)

    result = clean_text(value)

    return result if result else fallback


def number_value(value, default=0.0):
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def unique_list(items):
    result = []
    seen = set()

    for item in items:
        if isinstance(item, dict):
            item = (
                item.get("name")
                or item.get("skill")
                or item.get("title")
                or item.get("degree")
                or item.get("description")
                or ""
            )

        item = clean_text(item)

        if not item:
            continue

        key = item.lower()

        if key not in seen:
            seen.add(key)
            result.append(item)

    return result


def normalize_skill(skill):
    skill = clean_text(skill).lower().strip()

    aliases = {
        "js": "javascript",
        "reactjs": "react",
        "react.js": "react",
        "nodejs": "node.js",
        "ml": "machine learning",
        "ai": "artificial intelligence",
        "rest apis": "rest api",
        "rest apis development": "rest api",
        "scikit learn": "scikit-learn",
        "sklearn": "scikit-learn",
        "postgres": "postgresql",
    }

    skill = re.sub(r"\s+", " ", skill)

    return aliases.get(skill, skill)


# ---------------------------------------------------------
# CANDIDATE DATA
# ---------------------------------------------------------


def normalize_entries(items, section="general"):
    """
    Clean fragmented resume entries and combine continuation
    records into meaningful entries.
    """
    if not items:
        return []

    cleaned = []

    for item in items:
        if isinstance(item, str):
            value = item.strip()
            if value:
                cleaned.append({"description": value})
            continue

        if isinstance(item, dict):
            record = {
                str(k).strip().lower().replace(" ", "_"): v
                for k, v in item.items()
                if v not in (None, "", [], {})
            }
            if record:
                cleaned.append(record)

    if section == "projects":
        grouped = []

        for item in cleaned:
            title = (
                item.get("title")
                or item.get("project_name")
                or item.get("name")
            )

            description = item.get("description") or item.get("details")

            if title:
                grouped.append({
                    "title": clean_text(title),
                    "description": clean_text(description),
                    "technologies": item.get("technologies", []),
                })
            elif grouped:
                extra = clean_text(description)

                if extra:
                    previous = grouped[-1].get("description", "")
                    grouped[-1]["description"] = (
                        f"{previous}\n{extra}".strip()
                    )

        return grouped

    return cleaned


def get_candidate_profile(candidate, parsed_resume):
    profile_fields = [
        "skills",
        "education",
        "experience",
        "projects",
        "certifications",
        "languages",
        "professional_links",
    ]

    result = {}

    for field in profile_fields:
        profile_data = as_list(safe_get(candidate, field))
        resume_data = as_list(safe_get(parsed_resume, field))

        combined = profile_data + resume_data

        if field == "projects":
            result[field] = normalize_entries(
                combined, "projects"
            )
        else:
            result[field] = combined

    result["skills"] = unique_list(result["skills"])

    result["professional_summary"] = (
        safe_get(parsed_resume, "professional_summary")
        or safe_get(parsed_resume, "summary")
        or safe_get(candidate, "professional_summary")
        or safe_get(candidate, "summary")
        or ""
    )

    result["headline"] = safe_get(candidate, "headline", "")

    result["total_experience_years"] = max(
        number_value(
            safe_get(parsed_resume, "total_experience_years")
        ),
        number_value(
            safe_get(candidate, "total_experience_years")
        ),
    )

    return result


# ---------------------------------------------------------
# FETCH APPLICATION DATA
# ---------------------------------------------------------

def fetch_candidate_data(application_id, db: Session):

    application = (
        db.query(Application)
        .filter(Application.id == application_id)
        .first()
    )

    if not application:
        raise ValueError("Application not found.")

    candidate = (
        db.query(Candidate)
        .filter(Candidate.id == application.candidate_id)
        .first()
    )

    if not candidate:
        raise ValueError("Candidate not found.")

    job = (
        db.query(Job)
        .filter(Job.id == application.job_id)
        .first()
    )

    if not job:
        raise ValueError("Job not found.")

    resume = (
        db.query(Resume)
        .filter(Resume.candidate_id == candidate.id)
        .order_by(Resume.id.desc())
        .first()
    )

    parsed_resume = None

    if resume:
        parsed_resume = (
            db.query(ParsedResume)
            .filter(ParsedResume.resume_id == resume.id)
            .order_by(ParsedResume.id.desc())
            .first()
        )

    evaluation = (
        db.query(Evaluation)
        .filter(Evaluation.application_id == application.id)
        .order_by(Evaluation.id.desc())
        .first()
    )

    interviews = (
        db.query(Interview)
        .filter(Interview.application_id == application.id)
        .all()
    )

    interview_ids = [
        interview.id for interview in interviews
    ]

    feedback_records = []

    if interview_ids:
        feedback_records = (
            db.query(InterviewFeedback)
            .filter(
                InterviewFeedback.interview_id.in_(interview_ids)
            )
            .all()
        )

    return {
        "application": application,
        "candidate": candidate,
        "job": job,
        "resume": resume,
        "parsed_resume": parsed_resume,
        "evaluation": evaluation,
        "interviews": interviews,
        "feedback_records": feedback_records,
    }


# ---------------------------------------------------------
# INTERVIEW ANALYSIS
# ---------------------------------------------------------

def analyze_interviews(feedback_records):

    if not feedback_records:
        return {
            "available": False,
            "technical_score": None,
            "communication_score": None,
            "problem_solving_score": None,
            "overall_score": None,
            "strengths": [],
            "weaknesses": [],
            "comments": [],
            "recommendations": [],
            "summary": (
                "Interview feedback has not been submitted. "
                "Interview performance cannot yet be assessed."
            ),
        }

    technical = []
    communication = []
    problem_solving = []

    strengths = []
    weaknesses = []
    comments = []
    recommendations = []

    for record in feedback_records:

        for field, target in [
            ("technical_score", technical),
            ("communication_score", communication),
            ("problem_solving_score", problem_solving),
        ]:
            score = safe_get(record, field)

            if score is not None:
                target.append(number_value(score))

        for field, target in [
            ("strengths", strengths),
            ("weaknesses", weaknesses),
            ("comments", comments),
            ("recommendations", recommendations),
        ]:
            value = safe_get(record, field)

            if value:
                target.extend(as_list(value))

    def average(values):
        return (
            round(sum(values) / len(values), 2)
            if values else None
        )

    technical_avg = average(technical)
    communication_avg = average(communication)
    problem_avg = average(problem_solving)

    available_scores = [
        score for score in [
            technical_avg,
            communication_avg,
            problem_avg,
        ]
        if score is not None
    ]

    overall = average(available_scores)

    return {
        "available": bool(available_scores),
        "technical_score": technical_avg,
        "communication_score": communication_avg,
        "problem_solving_score": problem_avg,
        "overall_score": overall,
        "strengths": unique_list(strengths),
        "weaknesses": unique_list(weaknesses),
        "comments": unique_list(comments),
        "recommendations": unique_list(recommendations),
        "summary": (
            "Interview feedback is available and has been "
            "included in this assessment."
            if available_scores
            else "Interview feedback exists, but numerical scores "
                 "are unavailable."
        ),
    }


# ---------------------------------------------------------
# SKILL MATCHING
# ---------------------------------------------------------

def calculate_skill_match(candidate_skills, required_skills):

    candidate_map = {
        normalize_skill(skill): skill
        for skill in candidate_skills
    }

    required = unique_list(required_skills)

    if not required:
        return {
            "score": None,
            "matched": [],
            "missing": [],
        }

    matched = []
    missing = []

    for skill in required:

        normalized = normalize_skill(skill)

        if normalized in candidate_map:
            matched.append(skill)
            continue

        # Handle common related terms and phrases.
        found = any(
            normalized in candidate_skill
            or candidate_skill in normalized
            for candidate_skill in candidate_map
            if len(normalized) >= 4
            and len(candidate_skill) >= 4
        )

        if found:
            matched.append(skill)
        else:
            missing.append(skill)

    score = round(
        len(matched) / len(required) * 100,
        2
    )

    return {
        "score": score,
        "matched": matched,
        "missing": missing,
    }


# ---------------------------------------------------------
# EXPERIENCE ANALYSIS
# ---------------------------------------------------------

def calculate_experience_match(candidate_years, job):

    minimum = number_value(
        safe_get(job, "min_experience", 0)
    )

    maximum_raw = safe_get(job, "max_experience")
    maximum = (
        number_value(maximum_raw)
        if maximum_raw is not None
        else None
    )

    candidate_years = number_value(candidate_years)

    if candidate_years >= minimum:
        if maximum is not None and candidate_years > maximum:
            message = (
                f"Candidate reports {candidate_years:g} years "
                f"of experience, above the stated maximum "
                f"of {maximum:g} years."
            )
        else:
            message = (
                f"Candidate reports {candidate_years:g} years "
                f"of experience, meeting the minimum requirement "
                f"of {minimum:g} years."
            )

        return {
            "score": 100.0,
            "candidate_years": candidate_years,
            "required_minimum": minimum,
            "required_maximum": maximum,
            "message": message,
        }

    if minimum <= 0:
        score = 100.0
    else:
        score = round(
            min(candidate_years / minimum, 1) * 100,
            2
        )

    return {
        "score": score,
        "candidate_years": candidate_years,
        "required_minimum": minimum,
        "required_maximum": maximum,
        "message": (
            f"Candidate reports {candidate_years:g} years "
            f"against a minimum requirement of {minimum:g} years."
        ),
    }


# ---------------------------------------------------------
# JOB MATCHING
# ---------------------------------------------------------

def calculate_job_matching(profile, job, evaluation):

    candidate_skills = profile["skills"]

    required_skills = unique_list(
        as_list(safe_get(job, "required_skills"))
    )

    skill_result = calculate_skill_match(
        candidate_skills,
        required_skills
    )

    experience_result = calculate_experience_match(
        profile["total_experience_years"],
        job
    )

    # Use stored evaluation score when available.
    # Otherwise derive a transparent profile-based score.
    stored_score = safe_get(evaluation, "match_score")

    if stored_score is not None:
        match_score = number_value(stored_score)
        score_source = "Stored job-matching evaluation"
    else:
        skill_score = skill_result["score"]

        if skill_score is None:
            match_score = experience_result["score"]
        else:
            match_score = (
                skill_score * 0.75
                + experience_result["score"] * 0.25
            )

        score_source = "Calculated from candidate profile"

    matched_skills = (
        as_list(safe_get(evaluation, "skills_matched"))
        if evaluation else []
    )

    missing_skills = (
        as_list(safe_get(evaluation, "missing_skills"))
        if evaluation else []
    )

    if not matched_skills:
        matched_skills = skill_result["matched"]

    if not missing_skills:
        missing_skills = skill_result["missing"]

    return {
        "match_score": round(match_score, 2),
        "score_source": score_source,
        "skills_matched": unique_list(matched_skills),
        "missing_skills": unique_list(missing_skills),
        "skill_match_score": skill_result["score"],
        "experience_analysis": experience_result["message"],
        "experience_score": experience_result["score"],
        "required_skills": required_skills,
        "candidate_skills": candidate_skills,
        "ai_summary": (
            safe_get(evaluation, "ai_summary")
            if evaluation else None
        ),
    }


# ---------------------------------------------------------
# FINAL EVALUATION
# ---------------------------------------------------------

def generate_candidate_evaluation(data):

    candidate = data["candidate"]
    job = data["job"]
    application = data["application"]
    evaluation = data["evaluation"]

    profile = get_candidate_profile(
        candidate,
        data["parsed_resume"]
    )

    matching = calculate_job_matching(
        profile,
        job,
        evaluation
    )

    interview = analyze_interviews(
        data["feedback_records"]
    )

    match_score = matching["match_score"]
    interview_score = interview["overall_score"]

    # Resume-stage assessment is the default.
    # Interview contributes only when numerical feedback exists.
    if interview_score is not None:
        overall_score = round(
            match_score * 0.60
            + interview_score * 0.40,
            2
        )
        assessment_stage = "Resume and interview assessment"
    else:
        overall_score = match_score
        assessment_stage = "Preliminary resume-stage assessment"

    if overall_score >= 85:
        recommendation = "Strong Hire"
    elif overall_score >= 70:
        recommendation = "Hire"
    elif overall_score >= 50:
        recommendation = "Hold"
    else:
        recommendation = "No Hire"

    strengths = []
    concerns = []

    if matching["skills_matched"]:
        strengths.append(
            "Relevant skills: "
            + ", ".join(matching["skills_matched"])
        )

    if matching["missing_skills"]:
        concerns.append(
            "Skills not evidenced in the available profile: "
            + ", ".join(matching["missing_skills"])
        )

    if matching["experience_score"] >= 100:
        strengths.append(
            "The reported experience meets the job's minimum requirement."
        )
    else:
        concerns.append(
            "The reported experience is below the job's minimum requirement."
        )

    if profile["projects"]:
        strengths.append(
            f"The candidate has {len(profile['projects'])} "
            "project or project-description entries in the available profile."
        )

    if profile["certifications"]:
        strengths.append(
            f"{len(profile['certifications'])} certification entries are available."
        )

    if interview_score is None:
        concerns.append(
            "Interview performance has not yet been evaluated."
        )

    if not profile["education"]:
        concerns.append(
            "Education details are not available in the candidate profile or parsed resume."
        )

    if not profile["experience"]:
        concerns.append(
            "Detailed employment history is not available, even if a total experience value is reported."
        )

    if not strengths:
        strengths.append(
            "Insufficient evidence is available to identify specific strengths."
        )

    if not concerns:
        concerns.append(
            "No major evidence gaps were identified from the available information."
        )

    if interview_score is None:
        conclusion = (
            f"The candidate achieved a profile-based job match score "
            f"of {match_score:.1f}%. The current recommendation is "
            f"{recommendation}. This is a preliminary resume-stage "
            f"assessment, not a final hiring decision. The recruiter "
            f"should validate the candidate's practical skills and "
            f"experience during an interview."
        )
    else:
        conclusion = (
            f"The candidate achieved an overall assessment score "
            f"of {overall_score:.1f}%, combining job compatibility "
            f"and available interview feedback. The evidence supports "
            f"a {recommendation} recommendation. The recruiter should "
            f"consider the documented strengths, gaps and interview "
            f"feedback before making the final hiring decision."
        )

    return {
        "candidate": {
            "id": candidate.id,
            "name": safe_get(candidate, "full_name", "Candidate"),
            "email": safe_get(candidate, "email"),
            "phone": safe_get(candidate, "phone"),
            "location": safe_get(candidate, "location"),
            "headline": profile["headline"],
            "professional_summary": profile["professional_summary"],
        },

        "job": {
            "id": job.id,
            "title": safe_get(job, "title", "Position"),
            "department": safe_get(job, "department"),
            "location": safe_get(job, "location"),
            "employment_type": safe_get(job, "employment_type"),
        },

        "application": {
            "id": application.id,
            "status": safe_get(application, "status"),
            "applied_at": safe_get(application, "created_at"),
        },

        "resume_analysis": {
            "skills": profile["skills"],
            "education": profile["education"],
            "experience": profile["experience"],
            "projects": profile["projects"],
            "certifications": profile["certifications"],
            "languages": profile["languages"],
            "professional_links": profile["professional_links"],
            "total_experience_years": profile["total_experience_years"],
        },

        "job_matching": matching,

        "interview_analysis": interview,

        "overall_evaluation": {
            "overall_score": overall_score,
            "match_score": match_score,
            "interview_score": interview_score,
            "recommendation": recommendation,
            "assessment_stage": assessment_stage,
            "strengths": unique_list(strengths),
            "concerns": unique_list(concerns),
            "conclusion": conclusion,
            "requires_human_review": True,
        },
    }



# ---------------------------------------------------------
# PROFESSIONAL PDF REPORT - CORPORATE CANDIDATE REPORT UI
# ---------------------------------------------------------

def pdf_text(value, fallback="Not provided"):
    """Escape text safely for ReportLab Paragraph."""
    if value is None or value == "":
        value = fallback

    if isinstance(value, (dict, list)):
        value = clean_text(value)

    value = str(value)

    return (
        value.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\n", "<br/>")
    )


def report_date(value):
    if not value:
        return "Not provided"

    if isinstance(value, datetime):
        return value.strftime("%d %B %Y")

    return str(value)


def make_report_styles():
    styles = getSampleStyleSheet()

    styles.add(ParagraphStyle(
        name="ReportBrand",
        fontName="Helvetica-Bold",
        fontSize=17,
        leading=20,
        textColor=colors.HexColor("#172554"),
    ))

    styles.add(ParagraphStyle(
        name="ReportSubtitle",
        fontName="Helvetica",
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor("#64748B"),
    ))

    styles.add(ParagraphStyle(
        name="CandidateName",
        fontName="Helvetica-Bold",
        fontSize=19,
        leading=23,
        textColor=colors.HexColor("#172554"),
    ))

    styles.add(ParagraphStyle(
        name="CandidateRole",
        fontName="Helvetica",
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#475569"),
    ))

    styles.add(ParagraphStyle(
        name="SectionHeading",
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=15,
        textColor=colors.HexColor("#172554"),
        spaceBefore=8,
        spaceAfter=6,
    ))

    styles.add(ParagraphStyle(
        name="BodyReport",
        fontName="Helvetica",
        fontSize=8.3,
        leading=12,
        textColor=colors.HexColor("#334155"),
        spaceAfter=4,
    ))

    styles.add(ParagraphStyle(
        name="SmallReport",
        fontName="Helvetica",
        fontSize=7,
        leading=9,
        textColor=colors.HexColor("#64748B"),
    ))

    styles.add(ParagraphStyle(
        name="TableHeader",
        fontName="Helvetica-Bold",
        fontSize=7,
        leading=9,
        textColor=colors.white,
    ))

    styles.add(ParagraphStyle(
        name="TableCell",
        fontName="Helvetica",
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor("#334155"),
    ))

    styles.add(ParagraphStyle(
        name="TableCellBold",
        fontName="Helvetica-Bold",
        fontSize=7.5,
        leading=10,
        textColor=colors.HexColor("#172554"),
    ))

    styles.add(ParagraphStyle(
        name="ScoreLarge",
        fontName="Helvetica-Bold",
        fontSize=25,
        leading=29,
        textColor=colors.HexColor("#172554"),
        alignment=TA_CENTER,
    ))

    styles.add(ParagraphStyle(
        name="Recommendation",
        fontName="Helvetica-Bold",
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#166534"),
    ))

    styles.add(ParagraphStyle(
        name="WhiteSmall",
        fontName="Helvetica-Bold",
        fontSize=7,
        leading=9,
        textColor=colors.white,
    ))

    return styles


def report_section(title, styles, subtitle=None):
    result = [
        Spacer(1, 5 * mm),
        Paragraph(pdf_text(title), styles["SectionHeading"]),
    ]

    if subtitle:
        result.append(
            Paragraph(pdf_text(subtitle), styles["SmallReport"])
        )

    return result


def report_bullets(items, styles):
    if not items:
        return [
            Paragraph(
                "No information provided.",
                styles["BodyReport"]
            )
        ]

    result = []

    for item in items:
        result.append(
            Paragraph(
                "&#8226;&nbsp; " + pdf_text(item),
                styles["BodyReport"]
            )
        )

    return result


def report_entry_text(item, styles):
    """Render structured resume entries without losing their fields."""

    if not isinstance(item, dict):
        return Paragraph(
            pdf_text(item),
            styles["BodyReport"]
        )

    preferred_fields = [
        ("title", "Title"),
        ("degree", "Degree"),
        ("qualification", "Qualification"),
        ("institution", "Institution"),
        ("university", "University"),
        ("company", "Company"),
        ("organization", "Organization"),
        ("role", "Role"),
        ("position", "Position"),
        ("duration", "Duration"),
        ("start_date", "Start date"),
        ("end_date", "End date"),
        ("location", "Location"),
        ("description", "Description"),
        ("details", "Details"),
        ("technologies", "Technologies"),
        ("skills", "Skills"),
        ("grade", "Grade"),
        ("percentage", "Percentage"),
    ]

    parts = []

    for field, label in preferred_fields:
        value = item.get(field)

        if value is None or value == "":
            continue

        if isinstance(value, list):
            value = ", ".join(clean_text(v) for v in value)

        parts.append(
            f"<b>{label}:</b> {pdf_text(value)}"
        )

    if not parts:
        parts = [
            f"<b>{pdf_text(key)}:</b> {pdf_text(value)}"
            for key, value in item.items()
            if value is not None and value != ""
        ]

    return Paragraph(
        "<br/>".join(parts) if parts else "No details provided.",
        styles["BodyReport"]
    )


def report_entry_table(entries, styles):
    """Compact cards for education, employment and projects."""

    if not entries:
        return Paragraph(
            "No information provided.",
            styles["BodyReport"]
        )

    rows = []

    for index, entry in enumerate(entries, start=1):
        rows.append([
            Paragraph(
                f"<b>{index:02d}</b>",
                styles["TableCellBold"]
            ),
            report_entry_text(entry, styles),
        ])

    table = Table(
        rows,
        colWidths=[12 * mm, 155 * mm],
        repeatRows=0,
    )

    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#EEF2FF")),
        ("BACKGROUND", (1, 0), (1, -1), colors.HexColor("#F8FAFC")),
        ("BOX", (0, 0), (-1, -1), 0.4, colors.HexColor("#E2E8F0")),
        ("INNERGRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#E2E8F0")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))

    return table


def skill_rating(skill, matched):
    """Display evidence-based skill status."""

    if skill in matched:
        return "Matched"

    return "Not evidenced"


def make_skill_table(matching, styles):
    required = matching.get("required_skills") or []
    matched = matching.get("skills_matched") or []

    if not required:
        return Paragraph(
            "No required skills were specified for this job.",
            styles["BodyReport"]
        )

    rows = [[
        Paragraph("REQUIRED SKILL", styles["TableHeader"]),
        Paragraph("ASSESSMENT", styles["TableHeader"]),
    ]]

    for skill in required:
        is_matched = skill_rating(skill, matched) == "Matched"

        status_color = (
            "#15803D" if is_matched else "#B45309"
        )

        status_text = (
            "Matched" if is_matched else "Not evidenced"
        )

        rows.append([
            Paragraph(pdf_text(skill), styles["TableCell"]),
            Paragraph(
                f'<font color="{status_color}"><b>{status_text}</b></font>',
                styles["TableCell"]
            ),
        ])

    table = Table(
        rows,
        colWidths=[112 * mm, 55 * mm],
        repeatRows=1,
    )

    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#334155")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [
            colors.white,
            colors.HexColor("#F8FAFC"),
        ]),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E2E8F0")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))

    return table


def make_overview_table(candidate, job, application, styles):
    rows = [
        ("Candidate", candidate.get("name")),
        ("Email", candidate.get("email")),
        ("Phone", candidate.get("phone")),
        ("Location", candidate.get("location")),
        ("Applied position", job.get("title")),
        ("Department", job.get("department")),
        ("Employment type", job.get("employment_type")),
        ("Application ID", application.get("id")),
        ("Application date", report_date(application.get("applied_at"))),
        ("Application status", application.get("status")),
    ]

    data = []

    for label, value in rows:
        data.append([
            Paragraph(f"<b>{pdf_text(label)}</b>", styles["TableCell"]),
            Paragraph(pdf_text(value), styles["TableCell"]),
        ])

    table = Table(
        data,
        colWidths=[43 * mm, 124 * mm],
    )

    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
        ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#E2E8F0")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))

    return table


def make_score_card(overall, matching, interview, styles):
    score = number_value(overall.get("overall_score"))
    recommendation = overall.get("recommendation", "Pending")

    recommendation_colors = {
        "Strong Hire": ("#DCFCE7", "#166534"),
        "Hire": ("#DCFCE7", "#166534"),
        "Hold": ("#FEF3C7", "#92400E"),
        "No Hire": ("#FEE2E2", "#991B1B"),
    }

    bg, fg = recommendation_colors.get(
        recommendation,
        ("#E2E8F0", "#334155")
    )

    card = Table([
        [
            Paragraph(
                f"{score:.1f}%",
                styles["ScoreLarge"]
            ),
            Paragraph(
                f'<font color="{fg}"><b>{pdf_text(recommendation)}</b></font>'
                f"<br/><br/>"
                f"<font color='#475569'>{pdf_text(overall.get('assessment_stage'))}</font>",
                styles["BodyReport"]
            ),
        ]
    ], colWidths=[52 * mm, 115 * mm])

    card.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
        ("BACKGROUND", (1, 0), (1, 0), colors.HexColor(bg)),
        ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#CBD5E1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 12),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 12),
    ]))

    return card


def add_report_header(canvas, document):
    canvas.saveState()

    page_width, page_height = A4

    # Brand header
    canvas.setFillColor(colors.HexColor("#172554"))
    canvas.setFont("Helvetica-Bold", 15)
    canvas.drawString(18 * mm, page_height - 15 * mm, "HIREFLOW")

    canvas.setFillColor(colors.HexColor("#64748B"))
    canvas.setFont("Helvetica", 7)
    canvas.drawRightString(
        page_width - 18 * mm,
        page_height - 14 * mm,
        "CONFIDENTIAL  |  CANDIDATE REPORT"
    )

    canvas.setStrokeColor(colors.HexColor("#CBD5E1"))
    canvas.setLineWidth(0.6)
    canvas.line(
        18 * mm,
        page_height - 19 * mm,
        page_width - 18 * mm,
        page_height - 19 * mm,
    )

    # Footer
    canvas.setStrokeColor(colors.HexColor("#E2E8F0"))
    canvas.line(
        18 * mm,
        13 * mm,
        page_width - 18 * mm,
        13 * mm,
    )

    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(colors.HexColor("#64748B"))

    canvas.drawString(
        18 * mm,
        8 * mm,
        "HireFlow | AI-assisted recruitment report"
    )

    canvas.drawRightString(
        page_width - 18 * mm,
        8 * mm,
        f"Page {document.page}"
    )

    canvas.restoreState()


def generate_pdf_report(report):
    """
    Generates a polished corporate candidate report.

    Design characteristics:
    - Minimal navy and slate visual palette
    - Compact candidate profile header
    - Structured candidate and vacancy information
    - Highlighted recommendation and assessment score
    - Required-skill evidence table
    - Separate employment, education and project sections
    - Interview and recruiter assessment
    - Repeating header and footer
    """

    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=25 * mm,
        bottomMargin=20 * mm,
        title="HireFlow Candidate Evaluation Report",
        author="HireFlow",
    )

    styles = make_report_styles()

    candidate = report["candidate"]
    job = report["job"]
    application = report["application"]
    resume = report["resume_analysis"]
    matching = report["job_matching"]
    interview = report["interview_analysis"]
    overall = report["overall_evaluation"]

    story = []

    # -----------------------------------------------------
    # REPORT TITLE
    # -----------------------------------------------------

    story.append(Spacer(1, 3 * mm))

    story.append(
        Paragraph(
            "CANDIDATE EVALUATION",
            styles["ReportBrand"]
        )
    )

    story.append(
        Paragraph(
            "Professional profile and job compatibility assessment",
            styles["ReportSubtitle"]
        )
    )

    story.append(Spacer(1, 5 * mm))

    # -----------------------------------------------------
    # CANDIDATE PROFILE HEADER
    # -----------------------------------------------------

    candidate_name = pdf_text(candidate.get("name"))
    candidate_role = pdf_text(
        candidate.get("headline") or job.get("title")
    )

    profile_details = (
        f"<b>{candidate_role}</b><br/><br/>"
        f"{pdf_text(candidate.get('location'))}<br/>"
        f"{pdf_text(candidate.get('email'))}<br/>"
        f"{pdf_text(candidate.get('phone'))}"
    )

    profile_table = Table([
        [
            Paragraph(
                candidate_name,
                styles["CandidateName"]
            ),
            Paragraph(
                profile_details,
                styles["CandidateRole"]
            ),
        ]
    ], colWidths=[88 * mm, 79 * mm])

    profile_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
        ("BOX", (0, 0), (-1, -1), 0.7, colors.HexColor("#CBD5E1")),
        ("LINEBEFORE", (1, 0), (1, 0), 0.7, colors.HexColor("#CBD5E1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 11),
        ("RIGHTPADDING", (0, 0), (-1, -1), 11),
        ("TOPPADDING", (0, 0), (-1, -1), 12),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 12),
    ]))

    story.append(profile_table)

    # -----------------------------------------------------
    # CANDIDATE AND APPLICATION INFORMATION
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Candidate and Application Details",
            styles
        )
    )

    story.append(
        make_overview_table(
            candidate,
            job,
            application,
            styles
        )
    )

    # -----------------------------------------------------
    # OVERALL ASSESSMENT
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Overall Assessment",
            styles,
            "Summary of the candidate's compatibility with the vacancy."
        )
    )

    story.append(
        make_score_card(
            overall,
            matching,
            interview,
            styles
        )
    )

    story.append(Spacer(1, 3 * mm))

    score_details = (
        f"<b>Job match:</b> {matching['match_score']:.1f}%"
        f"&nbsp;&nbsp;&nbsp;&nbsp;"
        f"<b>Interview score:</b> "
        f"{interview['overall_score'] if interview['overall_score'] is not None else 'Not assessed'}"
        f"<br/>"
        f"<b>Scoring basis:</b> {pdf_text(matching['score_source'])}"
    )

    story.append(
        Paragraph(score_details, styles["BodyReport"])
    )

    # -----------------------------------------------------
    # PROFESSIONAL SUMMARY
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Professional Summary",
            styles
        )
    )

    story.append(
        Paragraph(
            pdf_text(candidate.get("professional_summary")),
            styles["BodyReport"]
        )
    )

    # -----------------------------------------------------
    # CURRENT PROFILE / EXPERIENCE
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Experience Assessment",
            styles
        )
    )

    story.append(
        Paragraph(
            f"<b>Reported total experience:</b> "
            f"{number_value(resume.get('total_experience_years')):g} years",
            styles["BodyReport"]
        )
    )

    story.append(
        Paragraph(
            pdf_text(matching.get("experience_analysis")),
            styles["BodyReport"]
        )
    )

    story.append(
        report_entry_table(
            resume.get("experience") or [],
            styles
        )
    )

    # -----------------------------------------------------
    # SKILLS / ROLE FIT
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Role Fit and Required Skills",
            styles,
            "Comparison of the vacancy requirements against skills evidenced in the available candidate profile."
        )
    )

    story.append(
        make_skill_table(matching, styles)
    )

    story.append(Spacer(1, 3 * mm))

    story.append(
        Paragraph(
            f"<b>Skill match:</b> "
            f"{matching['skill_match_score'] if matching['skill_match_score'] is not None else 'Not assessed'}"
            f"{'%' if matching['skill_match_score'] is not None else ''}",
            styles["BodyReport"]
        )
    )

    # -----------------------------------------------------
    # EDUCATION
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Education",
            styles
        )
    )

    story.append(
        report_entry_table(
            resume.get("education") or [],
            styles
        )
    )

    # -----------------------------------------------------
    # PROJECTS
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Projects and Practical Work",
            styles
        )
    )

    story.append(
        report_entry_table(
            resume.get("projects") or [],
            styles
        )
    )

    # -----------------------------------------------------
    # CERTIFICATIONS
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Certifications and Professional Development",
            styles
        )
    )

    story.append(
        report_entry_table(
            resume.get("certifications") or [],
            styles
        )
    )

    # -----------------------------------------------------
    # LANGUAGES
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Languages",
            styles
        )
    )

    story.extend(
        report_bullets(
            resume.get("languages") or [],
            styles
        )
    )

    # -----------------------------------------------------
    # INTERVIEW ASSESSMENT
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Interview Assessment",
            styles
        )
    )

    if interview.get("available"):
        interview_rows = [
            ("Technical score", interview.get("technical_score")),
            ("Communication score", interview.get("communication_score")),
            ("Problem-solving score", interview.get("problem_solving_score")),
            ("Overall interview score", interview.get("overall_score")),
        ]

        interview_data = []

        for label, value in interview_rows:
            interview_data.append([
                Paragraph(
                    f"<b>{pdf_text(label)}</b>",
                    styles["TableCell"]
                ),
                Paragraph(
                    pdf_text(value),
                    styles["TableCell"]
                ),
            ])

        interview_table = Table(
            interview_data,
            colWidths=[80 * mm, 87 * mm]
        )

        interview_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#E2E8F0")),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("RIGHTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 7),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ]))

        story.append(interview_table)

        story.append(Spacer(1, 3 * mm))

        story.append(
            Paragraph("<b>Identified strengths</b>", styles["BodyReport"])
        )
        story.extend(
            report_bullets(interview.get("strengths"), styles)
        )

        story.append(
            Paragraph("<b>Areas for improvement</b>", styles["BodyReport"])
        )
        story.extend(
            report_bullets(interview.get("weaknesses"), styles)
        )

        story.append(
            Paragraph("<b>Interviewer comments</b>", styles["BodyReport"])
        )
        story.extend(
            report_bullets(interview.get("comments"), styles)
        )

        story.append(
            Paragraph("<b>Recommendations</b>", styles["BodyReport"])
        )
        story.extend(
            report_bullets(interview.get("recommendations"), styles)
        )

    else:
        story.append(
            Paragraph(
                "Interview feedback has not been submitted. "
                "Interview performance has not been scored.",
                styles["BodyReport"]
            )
        )

    # -----------------------------------------------------
    # RECRUITER ASSESSMENT
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Recruiter Assessment",
            styles
        )
    )

    story.append(
        Paragraph(
            "<b>Identified strengths</b>",
            styles["BodyReport"]
        )
    )

    story.extend(
        report_bullets(
            overall.get("strengths"),
            styles
        )
    )

    story.append(Spacer(1, 2 * mm))

    story.append(
        Paragraph(
            "<b>Concerns and evidence gaps</b>",
            styles["BodyReport"]
        )
    )

    story.extend(
        report_bullets(
            overall.get("concerns"),
            styles
        )
    )

    # -----------------------------------------------------
    # FINAL RECOMMENDATION
    # -----------------------------------------------------

    story.extend(
        report_section(
            "Hiring Recommendation",
            styles
        )
    )

    recommendation = pdf_text(
        overall.get("recommendation")
    )

    conclusion = pdf_text(
        overall.get("conclusion")
    )

    recommendation_table = Table([
        [
            Paragraph(
                f"<b>{recommendation}</b><br/><br/>{conclusion}",
                styles["BodyReport"]
            )
        ]
    ], colWidths=[167 * mm])

    recommendation_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F1F5F9")),
        ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#CBD5E1")),
        ("LINEBEFORE", (0, 0), (0, 0), 3, colors.HexColor("#4F46E5")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 12),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 12),
    ]))

    story.append(recommendation_table)

    story.append(Spacer(1, 5 * mm))

    story.append(
        Paragraph(
            "<b>Important notice:</b> This document is an AI-assisted "
            "recruitment decision-support report. Its findings are based "
            "on the information available in HireFlow and do not replace "
            "independent recruiter review. The recruiter is responsible "
            "for validating candidate information and making the final "
            "hiring decision.",
            styles["SmallReport"]
        )
    )

    # Build PDF with repeating corporate header and footer.
    document.build(
        story,
        onFirstPage=add_report_header,
        onLaterPages=add_report_header,
    )

    buffer.seek(0)

    return buffer
