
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

def get_candidate_profile(candidate, parsed_resume):
    """
    Combines saved candidate profile information with
    parsed resume information.

    Saved profile information is used as a fallback.
    """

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

        # Prefer parsed resume information when present,
        # but retain saved profile entries as well.
        result[field] = profile_data + resume_data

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

    result["skills"] = unique_list(result["skills"])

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
# PDF HELPERS
# ---------------------------------------------------------

def pdf_text(value):

    value = display_value(value)

    return (
        value.replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace("\n", "<br/>")
    )


def make_bullet_list(items, styles):

    if not items:
        return [
            Paragraph("No information provided.", styles["BodyText"])
        ]

    return [
        Paragraph(
            "&#8226; " + pdf_text(item),
            styles["BodyText"]
        )
        for item in items
    ]


def make_section(title, styles):

    return [
        Spacer(1, 5 * mm),
        Paragraph(title, styles["SectionHeading"]),
        Spacer(1, 2 * mm),
    ]


def make_key_value_table(rows, styles):

    table_data = []

    for label, value in rows:
        table_data.append([
            Paragraph(
                f"<b>{pdf_text(label)}</b>",
                styles["SmallText"]
            ),
            Paragraph(
                pdf_text(value),
                styles["SmallText"]
            ),
        ])

    table = Table(
        table_data,
        colWidths=[42 * mm, 125 * mm],
        hAlign="LEFT",
    )

    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#EEF2FF")),
        ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#312E81")),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#DCE3EF")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 7),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
    ]))

    return table


def format_entry(item):

    if isinstance(item, dict):

        preferred_fields = [
            "title",
            "degree",
            "qualification",
            "institution",
            "company",
            "organization",
            "role",
            "position",
            "duration",
            "start_date",
            "end_date",
            "description",
            "details",
            "technologies",
        ]

        parts = []

        for field in preferred_fields:
            value = item.get(field)

            if value:
                parts.append(
                    f"<b>{pdf_text(field.replace('_', ' ').title())}:</b> "
                    f"{pdf_text(value)}"
                )

        if parts:
            return "<br/>".join(parts)

        return pdf_text(item)

    return pdf_text(item)


def add_entries(story, heading, entries, styles):

    story.extend(make_section(heading, styles))

    if not entries:
        story.append(
            Paragraph("No information provided.", styles["BodyText"])
        )
        return

    for index, entry in enumerate(entries, start=1):

        story.append(
            Paragraph(
                f"<b>{index}.</b> {format_entry(entry)}",
                styles["BodyText"]
            )
        )

        story.append(Spacer(1, 2 * mm))


# ---------------------------------------------------------
# PROFESSIONAL PDF REPORT
# ---------------------------------------------------------

def generate_pdf_report(report):

    buffer = BytesIO()

    document = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=18 * mm,
        leftMargin=18 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title="HireFlow AI Candidate Evaluation",
        author="HireFlow",
    )

    styles = getSampleStyleSheet()

    styles.add(ParagraphStyle(
        name="ReportTitle",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=22,
        leading=27,
        textColor=colors.HexColor("#312E81"),
        alignment=TA_CENTER,
        spaceAfter=5 * mm,
    ))

    styles.add(ParagraphStyle(
        name="Subtitle",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#64748B"),
        alignment=TA_CENTER,
    ))

    styles.add(ParagraphStyle(
        name="SectionHeading",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#3730A3"),
        spaceBefore=4 * mm,
        spaceAfter=2 * mm,
        borderPadding=4,
    ))

    styles.add(ParagraphStyle(
        name="Score",
        parent=styles["Normal"],
        fontName="Helvetica-Bold",
        fontSize=24,
        leading=30,
        textColor=colors.HexColor("#312E81"),
        alignment=TA_CENTER,
    ))

    styles.add(ParagraphStyle(
        name="SmallText",
        parent=styles["BodyText"],
        fontSize=8.5,
        leading=12,
    ))

    styles["BodyText"].fontName = "Helvetica"
    styles["BodyText"].fontSize = 9
    styles["BodyText"].leading = 13
    styles["BodyText"].spaceAfter = 3

    candidate = report["candidate"]
    job = report["job"]
    application = report["application"]
    resume = report["resume_analysis"]
    matching = report["job_matching"]
    interview = report["interview_analysis"]
    overall = report["overall_evaluation"]

    story = []

    # Header
    story.append(
        Paragraph("HIREFLOW", styles["ReportTitle"])
    )

    story.append(
        Paragraph(
            "AI-ASSISTED CANDIDATE EVALUATION REPORT",
            styles["Subtitle"]
        )
    )

    story.append(Spacer(1, 8 * mm))

    # Candidate and job details
    story.extend(make_section("1. Candidate Overview", styles))

    story.append(make_key_value_table([
        ("Candidate", candidate["name"]),
        ("Email", candidate["email"]),
        ("Phone", candidate["phone"]),
        ("Location", candidate["location"]),
        ("Headline", candidate["headline"]),
        ("Applied Position", job["title"]),
        ("Department", job["department"]),
        ("Application ID", application["id"]),
        ("Application Status", application["status"]),
        ("Application Date", application["applied_at"]),
    ], styles))

    # Overall assessment
    story.extend(make_section("2. Overall Evaluation", styles))

    score_table = Table([
        [
            Paragraph(
                f"{overall['overall_score']:.1f}%",
                styles["Score"]
            ),
            Paragraph(
                f"<b>{pdf_text(overall['recommendation'])}</b><br/><br/>"
                f"{pdf_text(overall['assessment_stage'])}",
                styles["BodyText"]
            ),
        ]
    ], colWidths=[55 * mm, 112 * mm])

    score_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#EEF2FF")),
        ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#C7D2FE")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 12),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 12),
    ]))

    story.append(score_table)

    story.append(Spacer(1, 3 * mm))

    story.append(
        Paragraph(
            f"<b>Job match:</b> {matching['match_score']:.1f}%"
            f"&nbsp;&nbsp;&nbsp; "
            f"<b>Interview score:</b> "
            f"{interview['overall_score'] if interview['overall_score'] is not None else 'Not assessed'}",
            styles["BodyText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Scoring source:</b> "
            + pdf_text(matching["score_source"]),
            styles["BodyText"]
        )
    )

    # Summary
    story.extend(make_section("3. Professional Summary", styles))

    story.append(
        Paragraph(
            pdf_text(candidate["professional_summary"]),
            styles["BodyText"]
        )
    )

    # Skills
    story.extend(make_section("4. Skills Assessment", styles))

    story.append(
        Paragraph(
            "<b>Candidate skills:</b> "
            + pdf_text(", ".join(resume["skills"])),
            styles["BodyText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Required skills matched:</b> "
            + pdf_text(", ".join(matching["skills_matched"])),
            styles["BodyText"]
        )
    )

    story.append(
        Paragraph(
            "<b>Required skills not evidenced:</b> "
            + pdf_text(", ".join(matching["missing_skills"])),
            styles["BodyText"]
        )
    )

    # Experience
    story.extend(make_section("5. Experience Assessment", styles))

    story.append(
        Paragraph(
            f"<b>Reported total experience:</b> "
            f"{resume['total_experience_years']:g} years",
            styles["BodyText"]
        )
    )

    story.append(
        Paragraph(
            pdf_text(matching["experience_analysis"]),
            styles["BodyText"]
        )
    )

    add_entries(
        story,
        "Professional Employment History",
        resume["experience"],
        styles,
    )

    # Education and projects
    add_entries(
        story,
        "6. Education",
        resume["education"],
        styles,
    )

    add_entries(
        story,
        "7. Projects",
        resume["projects"],
        styles,
    )

    add_entries(
        story,
        "8. Certifications",
        resume["certifications"],
        styles,
    )

    add_entries(
        story,
        "9. Languages",
        resume["languages"],
        styles,
    )

    # Interview
    story.extend(make_section("10. Interview Assessment", styles))

    if interview["available"]:

        story.append(
            make_key_value_table([
                ("Technical", interview["technical_score"]),
                ("Communication", interview["communication_score"]),
                ("Problem Solving", interview["problem_solving_score"]),
                ("Overall Interview", interview["overall_score"]),
            ], styles)
        )

        story.extend(make_bullet_list(
            interview["strengths"],
            styles
        ))

        story.append(
            Paragraph("<b>Areas for improvement</b>", styles["BodyText"])
        )

        story.extend(make_bullet_list(
            interview["weaknesses"],
            styles
        ))

        story.append(
            Paragraph("<b>Interviewer comments</b>", styles["BodyText"])
        )

        story.extend(make_bullet_list(
            interview["comments"],
            styles
        ))

    else:

        story.append(
            Paragraph(
                "Interview feedback is not available. "
                "No interview score has been fabricated.",
                styles["BodyText"]
            )
        )

    # Strengths and concerns
    story.extend(make_section("11. Recruiter Assessment", styles))

    story.append(
        Paragraph("<b>Identified Strengths</b>", styles["BodyText"])
    )

    story.extend(make_bullet_list(
        overall["strengths"],
        styles
    ))

    story.append(
        Spacer(1, 2 * mm)
    )

    story.append(
        Paragraph("<b>Concerns and Evidence Gaps</b>", styles["BodyText"])
    )

    story.extend(make_bullet_list(
        overall["concerns"],
        styles
    ))

    # Conclusion
    story.extend(make_section("12. Hiring Recommendation", styles))

    conclusion_table = Table([
        [
            Paragraph(
                f"<b>{pdf_text(overall['recommendation'])}</b><br/><br/>"
                + pdf_text(overall["conclusion"]),
                styles["BodyText"]
            )
        ]
    ], colWidths=[167 * mm])

    conclusion_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
        ("BOX", (0, 0), (-1, -1), 0.8, colors.HexColor("#CBD5E1")),
        ("LEFTPADDING", (0, 0), (-1, -1), 12),
        ("RIGHTPADDING", (0, 0), (-1, -1), 12),
        ("TOPPADDING", (0, 0), (-1, -1), 12),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 12),
    ]))

    story.append(conclusion_table)

    story.append(Spacer(1, 5 * mm))

    story.append(
        Paragraph(
            "<b>Important:</b> This report is an AI-assisted "
            "decision-support document. It is based on the candidate "
            "information available in HireFlow. The recruiter must "
            "validate the evidence and make the final hiring decision.",
            styles["SmallText"]
        )
    )

    def add_page_footer(canvas, doc):

        canvas.saveState()

        canvas.setStrokeColor(
            colors.HexColor("#E2E8F0")
        )

        canvas.line(
            18 * mm,
            13 * mm,
            A4[0] - 18 * mm,
            13 * mm,
        )

        canvas.setFont("Helvetica", 8)
        canvas.setFillColor(
            colors.HexColor("#64748B")
        )

        canvas.drawString(
            18 * mm,
            8 * mm,
            "HireFlow | Confidential Candidate Evaluation"
        )

        canvas.drawRightString(
            A4[0] - 18 * mm,
            8 * mm,
            f"Page {doc.page}"
        )

        canvas.restoreState()

    document.build(
        story,
        onFirstPage=add_page_footer,
        onLaterPages=add_page_footer,
    )

    buffer.seek(0)

    return buffer
