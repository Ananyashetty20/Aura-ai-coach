"""Gemini LLM access for the AURA agents.

Configuration and generation are both fault tolerant: a missing or invalid
API key produces a friendly message instead of a 500, so the UI never breaks
mid-demo.
"""

import google.generativeai as genai

from utils.config import GEMINI_API_KEY

MODEL_NAME = "gemini-2.5-flash"

OFFLINE_MESSAGE = (
    "I could not reach the AI service just now. "
    "Your profile, memory and health calculators are still working - "
    "please try that question again in a moment."
)

_model = None
_config_error = None

# Outcome of the most recent generate call: None = not tried yet.
_last_call_ok = None

if not GEMINI_API_KEY:
    _config_error = "GEMINI_API_KEY is missing from backend/.env"
else:
    try:
        genai.configure(api_key=GEMINI_API_KEY)
        _model = genai.GenerativeModel(MODEL_NAME)
    except Exception as exc:
        _config_error = f"{type(exc).__name__}: {exc}"


def gemini_status():
    """Report LLM availability for the /status endpoint."""

    return {
        "available": _model is not None and _last_call_ok is not False,
        "configured": _model is not None,
        "verified": _last_call_ok,
        "model": MODEL_NAME,
        "error": _config_error,
    }


def generate_response(prompt: str):

    global _last_call_ok, _config_error

    if _model is None:
        print(f"[GEMINI] not configured - {_config_error}")
        return OFFLINE_MESSAGE

    system_prompt = f"""
    You are AURA AI, a Health & Life Companion.

    Return responses in clean readable text.

    Do NOT use markdown.
    Do NOT use asterisks.
    Do NOT use headings.
    Do NOT use bullet symbols like *, #, or -.

    Keep responses structured and easy to read.

    User Request:
    {prompt}
    """

    try:
        response = _model.generate_content(system_prompt)

        text = (getattr(response, "text", "") or "").strip()

        _last_call_ok = True
        _config_error = None

        if not text:
            return (
                "I did not get a usable answer back that time. "
                "Could you rephrase the question?"
            )

        return text

    except Exception as exc:
        _last_call_ok = False
        _config_error = f"{type(exc).__name__}: {exc}"

        print(f"[GEMINI] generation failed - {type(exc).__name__}: {exc}")

        return OFFLINE_MESSAGE
