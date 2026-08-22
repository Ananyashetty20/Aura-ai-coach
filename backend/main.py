from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from api.chat import router as chat_router
from api.voice import router as voice_router
from api.tts import router as tts_router

app = FastAPI(
    title="AURA AI",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "https://aura-ai-coach.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    """Never return a bare stack trace to the UI."""

    print(f"[API] unhandled error on {request.url.path} - "
          f"{type(exc).__name__}: {exc}")

    return JSONResponse(
        status_code=500,
        content={
            "detail": "AURA hit an unexpected error. Please try again."
        },
    )


# Routes
app.include_router(chat_router)
app.include_router(voice_router)
app.include_router(tts_router)


@app.get("/")
def root():
    return {
        "message": "AURA AI Backend Running"
    }


@app.get("/status")
def status():
    """Subsystem health, used by the UI connection indicator."""

    from services.gemini_service import gemini_status
    from rag.rag_pipeline import rag_status

    gemini = gemini_status()
    rag = rag_status()

    return {
        "status": "ok",
        "gemini": gemini,
        "rag": rag,
        "voice": {"tts_voice": "en-US-JennyNeural"},
        "agents": [
            "diet",
            "fitness",
            "health",
            "life_coach",
        ],
    }
