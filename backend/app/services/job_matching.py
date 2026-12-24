import re

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


# --------------------------------------------------
# 1. Skill normalization
# --------------------------------------------------

def normalize_skill(skill):

    skill = skill.lower().strip()

    skill = re.sub(r"[^a-z0-9+#. ]", "", skill)

    aliases = {
        "js": "javascript",
        "reactjs": "react",
        "nodejs": "node.js",
        "ml": "machine learning",
        "ai": "artificial intelligence",
        "rest apis": "rest api"
    }

    return aliases.get(skill, skill)


# --------------------------------------------------
# 2. Calculate skill match
# --------------------------------------------------

def calculate_skill_match(required_skills, candidate_skills):

    required = {
        normalize_skill(skill)
        for skill in (required_skills or [])
    }

    candidate = {
        normalize_skill(skill)
        for skill in (candidate_skills or [])
    }

    if not required:

        return {
            "score": 100.0,
            "matched_skills": list(candidate),
            "missing_skills": []
        }

    matched = required.intersection(candidate)

    missing = required.difference(candidate)

    score = (len(matched) / len(required)) * 100

    return {
        "score": round(score, 2),
        "matched_skills": sorted(matched),
        "missing_skills": sorted(missing)
    }


# --------------------------------------------------
# 3. Calculate experience match
# --------------------------------------------------

def calculate_experience_match(
    candidate_experience,
    minimum_experience,
    maximum_experience
):

    candidate_experience = float(candidate_experience or 0)

    minimum_experience = float(minimum_experience or 0)

    maximum_experience = (
        float(maximum_experience)
        if maximum_experience is not None
        else None
    )

    if minimum_experience == 0 and maximum_experience is None:

        return 100.0

    if candidate_experience < minimum_experience:

        if minimum_experience == 0:
            return 100.0

        score = (
            candidate_experience / minimum_experience
        ) * 100

        return round(min(score, 100), 2)

    return 100.0


# --------------------------------------------------
# 4. Calculate text relevance using TF-IDF
# --------------------------------------------------

def calculate_text_similarity(job_description, resume_text):

    job_description = job_description or ""

    resume_text = resume_text or ""

    if not job_description.strip() or not resume_text.strip():

        return 0.0

    documents = [
        job_description,
        resume_text
    ]

    vectorizer = TfidfVectorizer(
        stop_words="english",
        ngram_range=(1, 2)
    )

    try:

        vectors = vectorizer.fit_transform(documents)

        similarity = cosine_similarity(
            vectors[0:1],
            vectors[1:2]
        )[0][0]

        return round(float(similarity * 100), 2)

    except ValueError:

        return 0.0


# --------------------------------------------------
# 5. Convert parsed resume into searchable text
# --------------------------------------------------

def build_resume_text(parsed_resume):

    parts = []

    parts.append(parsed_resume.full_name or "")

    parts.extend(parsed_resume.skills or [])

    for education in parsed_resume.education or []:

        if isinstance(education, dict):

            parts.extend(
                str(value)
                for value in education.values()
                if value
            )

    for experience in parsed_resume.experience or []:

        if isinstance(experience, dict):

            parts.extend(
                str(value)
                for value in experience.values()
                if value
            )

    for project in parsed_resume.projects or []:

        if isinstance(project, dict):

            parts.extend(
                str(value)
                for value in project.values()
                if value
            )

    return " ".join(parts)


# --------------------------------------------------
# 6. Generate complete candidate evaluation
# --------------------------------------------------

def evaluate_candidate(job, parsed_resume):

    skill_result = calculate_skill_match(
        job.required_skills,
        parsed_resume.skills
    )

    experience_score = calculate_experience_match(
        parsed_resume.total_experience_years,
        job.experience_min,
        job.experience_max
    )

    resume_text = build_resume_text(parsed_resume)

    text_score = calculate_text_similarity(
        job.description,
        resume_text
    )

    # Weighted final score

    if job.required_skills:

        final_score = (
            skill_result["score"] * 0.65
            + experience_score * 0.20
            + text_score * 0.15
        )

    else:

        final_score = (
            experience_score * 0.35
            + text_score * 0.65
        )

    # Experience explanation

    experience_analysis = (
        f"Candidate experience: "
        f"{parsed_resume.total_experience_years or 0} years. "
        f"Required experience: "
        f"{job.experience_min or 0} to "
        f"{job.experience_max if job.experience_max is not None else 'not specified'} years. "
        f"Experience match score: {experience_score}%."
    )

    # Recommendation

    if final_score >= 85:

        recommendation = "Excellent Match"

    elif final_score >= 70:

        recommendation = "Good Match"

    elif final_score >= 50:

        recommendation = "Moderate Match"

    else:

        recommendation = "Low Match"

    ai_summary = (
        f"{recommendation}. "
        f"Overall compatibility: {round(final_score, 2)}%. "
        f"Skills matched: "
        f"{len(skill_result['matched_skills'])}. "
        f"Missing skills: "
        f"{len(skill_result['missing_skills'])}. "
        f"Experience score: {experience_score}%. "
        f"Job-description relevance: {text_score}%."
    )

    return {
        "match_score": round(final_score, 2),
        "skills_matched": skill_result["matched_skills"],
        "missing_skills": skill_result["missing_skills"],
        "experience_analysis": experience_analysis,
        "ai_summary": ai_summary
    }