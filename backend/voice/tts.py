"""Edge TTS synthesis (en-US-JennyNeural).

Audio is written into data/tts/ instead of the project root so generated
clips stay out of the source tree, and the API deletes each file once it has
been streamed to the browser.
"""

import asyncio
import os
import re
import uuid

VOICE = "en-US-JennyNeural"

OUTPUT_DIR = os.path.join("data", "tts")

# Guard against a single clip running for minutes during a live demo.
MAX_CHARS = 1200


def clean_for_speech(text: str) -> str:
    """Strip characters that Edge TTS reads out awkwardly."""

    text = re.sub(r"[*#`_>|]", " ", text or "")

    # Drop emoji and other symbol characters.
    text = re.sub(r"[^\w\s.,!?;:'\"()\-/%\n]", " ", text)

    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)

    text = text.strip()

    if len(text) > MAX_CHARS:
        clipped = text[:MAX_CHARS]

        # Prefer to end on a sentence boundary.
        cut = max(
            clipped.rfind("."),
            clipped.rfind("!"),
            clipped.rfind("?")
        )

        text = clipped[: cut + 1] if cut > 200 else clipped

    return text


def speak(text):
    """Synthesise text to an mp3 and return its path."""

    import edge_tts

    spoken = clean_for_speech(text)

    if not spoken:
        raise ValueError("Nothing to speak.")

    os.makedirs(OUTPUT_DIR, exist_ok=True)

    filename = os.path.join(
        OUTPUT_DIR,
        f"response_{uuid.uuid4().hex}.mp3"
    )

    async def generate():

        communicate = edge_tts.Communicate(
            text=spoken,
            voice=VOICE
        )

        await communicate.save(filename)

    asyncio.run(generate())

    return filename
