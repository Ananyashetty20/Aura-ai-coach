from fastapi import APIRouter, HTTPException

from models.chat import ChatRequest, ChatResponse, ProfileUpdate
from agents.router_agent import route_detailed

from memory.chat_memory import add_message, get_history, clear_history
from services.profile_service import (
    get_profile,
    update_profile,
    profile_metrics,
    ProfileValidationError,
)
from memory.progress_memory import get_workouts

router = APIRouter()


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest):

    message = (request.message or "").strip()

    if not message:
        raise HTTPException(
            status_code=400,
            detail="Please type a message first."
        )

    # Save user message
    add_message("user", message)

    # Process query
    result = route_detailed(message)

    # Save assistant response
    add_message("assistant", result["response"], agent=result["agent"])

    return ChatResponse(
        response=result["response"],
        agent=result["agent"],
        agent_label=result["agent_label"],
        agent_icon=result["agent_icon"],
        rag_used=result["rag_used"],
    )


@router.get("/history")
def history(limit: int = 100):
    """Recent transcript, oldest first. Backs the chat history sidebar."""

    messages = get_history()

    if limit and limit > 0:
        messages = messages[-limit:]

    return {"messages": messages}


@router.delete("/history")
def delete_history():

    clear_history()

    return {"messages": []}


@router.get("/profile")
def profile():

    return get_profile()


@router.post("/profile")
def save_profile(update: ProfileUpdate):

    try:
        return update_profile(update.model_dump(exclude_unset=True))

    except ProfileValidationError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/metrics")
def metrics():
    """Profile plus derived health numbers for the dashboard."""

    return {
        "profile": get_profile(),
        "metrics": profile_metrics(),
        "workouts": get_workouts(),
    }


@router.get("/workouts")
def workouts():

    return {
        "workouts": get_workouts()
    }
