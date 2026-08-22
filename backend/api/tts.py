import os

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from voice.tts import speak

router = APIRouter()


def _remove(path: str):
    try:
        os.remove(path)
    except OSError:
        pass


@router.post("/speak")
def text_to_speech(data: dict):

    text = (data or {}).get("text", "")

    if not str(text).strip():
        raise HTTPException(
            status_code=400,
            detail="No text to speak."
        )

    try:
        audio_file = speak(text)

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    except Exception as exc:
        print(f"[TTS] failed - {type(exc).__name__}: {exc}")

        raise HTTPException(
            status_code=503,
            detail="Voice playback is unavailable right now."
        )

    return FileResponse(
        audio_file,
        media_type="audio/mpeg",
        filename="aura_response.mp3",
        # Delete the clip once it has been streamed to the browser.
        background=BackgroundTask(_remove, audio_file),
    )
