"""Server-side voice loop (microphone attached to the backend machine).

The browser uses the Web Speech API plus /speak instead; this endpoint is the
local/offline path. Imports are lazy so a missing microphone stack
(PyAudio / SpeechRecognition) can never prevent the API from starting.
"""

import asyncio

from fastapi import APIRouter, HTTPException

from agents.router_agent import route_detailed

router = APIRouter()


@router.post("/voice-chat")
def voice_chat():

    try:
        from voice.stt import listen
    except Exception as exc:
        print(f"[VOICE] microphone stack unavailable - {exc}")

        raise HTTPException(
            status_code=503,
            detail="Server-side microphone is not available on this machine."
        )

    user_text = (listen() or "").strip()

    if not user_text:
        raise HTTPException(
            status_code=400,
            detail="I did not catch that. Please try speaking again."
        )

    result = route_detailed(user_text)

    try:
        from voice.neural_tts import speak

        # speak() is a coroutine; run it to completion instead of dropping it.
        asyncio.run(speak(result["response"]))

    except Exception as exc:
        print(f"[VOICE] playback failed - {type(exc).__name__}: {exc}")

    return {
        "user": user_text,
        "response": result["response"],
        "agent": result["agent"],
        "agent_label": result["agent_label"],
    }
