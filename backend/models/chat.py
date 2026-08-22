from typing import Optional, Union

from pydantic import BaseModel

# The UI may send numbers or strings for the numeric fields; both are accepted
# and normalised by services.profile_service.
Value = Union[str, int, float, None]


class ChatRequest(BaseModel):
    message: str


class ChatResponse(BaseModel):
    response: str

    # Additive fields: existing clients that only read `response` keep working.
    agent: str = "life_coach"
    agent_label: str = "Life Coach"
    agent_icon: str = ""
    rag_used: bool = False


class ProfileUpdate(BaseModel):
    """Every field optional so the UI can send partial updates."""

    name: Value = None
    age: Value = None
    weight: Value = None
    height: Value = None
    goal: Value = None
    diet_type: Value = None
    activity_level: Value = None
