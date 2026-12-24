import re
from datetime import datetime


# ==========================================
# 1. TECHNICAL SKILLS DATABASE
# ==========================================

SKILLS_DATABASE = [
    "Python",
    "Java",
    "C",
    "C++",
    "JavaScript",
    "TypeScript",
    "HTML",
    "CSS",
    "React",
    "Node.js",
    "Express",
    "FastAPI",
    "Django",
    "Flask",
    "Spring Boot",
    "MySQL",
    "PostgreSQL",
    "MongoDB",
    "SQL",
    "Machine Learning",
    "Deep Learning",
    "Artificial Intelligence",
    "NLP",
    "TensorFlow",
    "PyTorch",
    "Scikit-learn",
    "Pandas",
    "NumPy",
    "XGBoost",
    "AWS",
    "Azure",
    "Docker",
    "Git",
    "GitHub",
    "REST API",
    "REST APIs",
    "Data Structures",
    "Algorithms",
    "OOP",
    "Power BI",
    "Linux",
    "Fraud Detection"
]


# ==========================================
# 2. REGULAR EXPRESSIONS
# ==========================================

EMAIL_PATTERN = (
    r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b'
)

PHONE_PATTERN = (
    r'(?<!\w)(?:\+?\d{1,3}[-.\s]?)?'
    r'(?:\d{10}|\d{5}[-.\s]\d{5})(?!\w)'
)


# ==========================================
# 3. SECTION HEADINGS
# ==========================================

SECTION_NAMES = {
    "education": [
        "education",
        "academic background",
        "academic qualifications"
    ],

    "experience": [
        "experience",
        "work experience",
        "professional experience",
        "internship",
        "internships"
    ],

    "projects": [
        "projects",
        "academic projects",
        "personal projects",
        "project experience"
    ],

    "skills": [
        "skills",
        "technical skills",
        "technical expertise",
        "core competencies"
    ]
}


# ==========================================
# 4. TEXT CLEANING
# ==========================================

def clean_text(text: str):

    text = text.replace("\r", "\n")

    text = re.sub(r'[ \t]+', ' ', text)

    text = re.sub(r'\n+', '\n', text)

    return text.strip()


# ==========================================
# 5. EMAIL EXTRACTION
# ==========================================

def extract_email(text: str):

    match = re.search(EMAIL_PATTERN, text)

    return match.group(0) if match else None


# ==========================================
# 6. PHONE EXTRACTION
# ==========================================

def extract_phone(text: str):

    match = re.search(PHONE_PATTERN, text)

    return match.group(0).strip() if match else None


# ==========================================
# 7. NAME EXTRACTION
# ==========================================

def extract_name(text: str):

    lines = text.split("\n")

    for line in lines[:10]:

        line = line.strip()

        if not line:
            continue

        if re.search(EMAIL_PATTERN, line):
            continue

        if re.search(PHONE_PATTERN, line):
            continue

        if "http" in line.lower():
            continue

        if len(line) > 60:
            continue

        if re.search(r'\d', line):
            continue

        words = line.split()

        if 2 <= len(words) <= 5:

            if all(
                re.fullmatch(r"[A-Za-z][A-Za-z.'-]*", word)
                for word in words
            ):
                return line

    return None


# ==========================================
# 8. SKILL EXTRACTION
# ==========================================

def extract_skills(text: str):

    found_skills = []

    text_lower = text.lower()

    for skill in SKILLS_DATABASE:

        pattern = (
            r'(?<![a-z0-9])'
            + re.escape(skill.lower())
            + r'(?![a-z0-9])'
        )

        if re.search(pattern, text_lower):

            if skill not in found_skills:

                found_skills.append(skill)

    return found_skills


# ==========================================
# 9. SECTION EXTRACTION
# ==========================================

def normalize_heading(line: str):

    return re.sub(
        r'[:\s]+$',
        '',
        line.strip().lower()
    )


def extract_section(text: str, section_type: str):

    lines = text.split("\n")

    keywords = SECTION_NAMES[section_type]

    all_headings = [
        heading
        for values in SECTION_NAMES.values()
        for heading in values
    ]

    start_index = None

    for index, line in enumerate(lines):

        if normalize_heading(line) in keywords:

            start_index = index + 1

            break

    if start_index is None:

        return []

    extracted_lines = []

    for line in lines[start_index:]:

        cleaned_line = line.strip()

        if normalize_heading(cleaned_line) in all_headings:

            break

        if cleaned_line:

            extracted_lines.append(cleaned_line)

    return extracted_lines[:30]


# ==========================================
# 10. EDUCATION EXTRACTION
# ==========================================

def extract_education(text: str):

    lines = extract_section(text, "education")

    education_records = []

    for line in lines:

        if re.search(
            r'B\.?Tech|M\.?Tech|B\.?E\.?|M\.?E\.?|'
            r'B\.?Sc|M\.?Sc|BCA|MCA|Ph\.?D',
            line,
            re.IGNORECASE
        ):

            education_records.append({

                "degree": line,

                "field": (
                    "Computer Science and Engineering"
                    if re.search(
                        r'computer science',
                        line,
                        re.IGNORECASE
                    )
                    else None
                ),

                "institution": None,

                "year": None

            })

        else:

            if education_records and not education_records[-1]["institution"]:

                education_records[-1]["institution"] = line

    return education_records


# ==========================================
# 11. EXPERIENCE EXTRACTION
# ==========================================

def extract_experience(text: str):

    lines = extract_section(text, "experience")

    if not lines:

        return []

    role_keywords = [
        "intern",
        "developer",
        "engineer",
        "analyst",
        "manager",
        "designer",
        "consultant"
    ]

    role = None

    description = []

    for line in lines:

        if any(
            keyword in line.lower()
            for keyword in role_keywords
        ) and role is None:

            role = line

        else:

            description.append(line)

    if role is None:

        return []

    return [{

        "role": role,

        "company": None,

        "duration": None,

        "description": description

    }]


# ==========================================
# 12. PROJECT EXTRACTION
# ==========================================

def extract_projects(text: str):

    lines = extract_section(text, "projects")

    projects = []

    current_project = None

    for line in lines:

        if current_project is None:

            current_project = {

                "name": line,

                "description": "",

                "technologies": []

            }

        else:

            current_project["description"] += (
                " " + line
            )

    if current_project:

        current_project["description"] = (
            current_project["description"].strip()
        )

        current_project["technologies"] = extract_skills(
            current_project["description"]
        )

        projects.append(current_project)

    return projects


# ==========================================
# 13. EXPERIENCE DURATION
# ==========================================

def calculate_experience(text: str):

    current_year = datetime.now().year

    pattern = (
        r'\b(19\d{2}|20\d{2})'
        r'\s*(?:-|–|to)\s*'
        r'(19\d{2}|20\d{2}|present|current)\b'
    )

    matches = re.findall(
        pattern,
        text,
        re.IGNORECASE
    )

    total_months = 0

    for start, end in matches:

        start_year = int(start)

        end_year = (
            current_year
            if end.lower() in ["present", "current"]
            else int(end)
        )

        if start_year <= end_year <= current_year:

            total_months += (
                end_year - start_year
            ) * 12

    return round(total_months / 12, 1)


# ==========================================
# 14. MAIN PARSER
# ==========================================

def parse_resume(text: str):

    text = clean_text(text)

    return {

        "full_name": extract_name(text),

        "email": extract_email(text),

        "phone": extract_phone(text),

        "skills": extract_skills(text),

        "education": extract_education(text),

        "experience": extract_experience(text),

        "projects": extract_projects(text),

        "total_experience_years": calculate_experience(text)

    }