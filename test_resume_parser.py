import json

from backend.app.services.resume_parser import parse_resume


with open("sample_resume.txt", "r", encoding="utf-8") as file:

    resume_text = file.read()


result = parse_resume(resume_text)


print("\n========== PARSED RESUME ==========\n")

print(
    json.dumps(
        result,
        indent=4,
        ensure_ascii=False
    )
)