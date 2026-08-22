import json
import os

from datetime import datetime

FILE_PATH = "data/conversations/chat_history.json"


def load_history():

    if not os.path.exists(FILE_PATH):

        os.makedirs(os.path.dirname(FILE_PATH), exist_ok=True)

        with open(FILE_PATH, "w") as file:
            json.dump([], file)

        return []

    try:
        with open(FILE_PATH, "r", encoding="utf-8") as file:
            history = json.load(file)
    except (json.JSONDecodeError, OSError):
        # A corrupted transcript must not break the chat endpoint.
        return []

    return history if isinstance(history, list) else []


def save_history(history):

    os.makedirs(os.path.dirname(FILE_PATH), exist_ok=True)

    with open(FILE_PATH, "w", encoding="utf-8") as file:
        json.dump(history, file, indent=4, ensure_ascii=False)


def add_message(role, message, agent=None):

    history = load_history()

    entry = {
        "role": role,
        "message": message,
        "timestamp": datetime.now().isoformat(timespec="seconds"),
    }

    if agent:
        entry["agent"] = agent

    history.append(entry)

    save_history(history)


def get_history():

    return load_history()


def clear_history():
    """Reset the stored transcript. Used by the Clear History control."""

    save_history([])

    return []
