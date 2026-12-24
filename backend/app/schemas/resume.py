from pydantic import BaseModel, ConfigDict
from datetime import datetime


class ResumeResponse(BaseModel):
    id: int
    candidate_id: int
    file_name: str
    file_path: str
    file_type: str | None
    extracted_text: str | None
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)