
from datetime import datetime
from pydantic import BaseModel, ConfigDict


class NotificationLogResponse(BaseModel):

    id: int
    interview_id: int
    event_type: str
    event_key: str
    notification_status: str
    attempts: int
    response_message: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
