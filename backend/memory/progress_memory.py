import json
import os

FILE_PATH = "data/users/progress.json"

DEFAULT_PROGRESS = {"workouts_completed": 0}


def load_progress():

    if not os.path.exists(FILE_PATH):
        save_progress(dict(DEFAULT_PROGRESS))
        return dict(DEFAULT_PROGRESS)

    try:
        with open(FILE_PATH, "r", encoding="utf-8") as file:
            data = json.load(file)
    except (json.JSONDecodeError, OSError):
        return dict(DEFAULT_PROGRESS)

    if not isinstance(data, dict):
        return dict(DEFAULT_PROGRESS)

    data.setdefault("workouts_completed", 0)

    return data


def save_progress(data):

    os.makedirs(os.path.dirname(FILE_PATH), exist_ok=True)

    with open(FILE_PATH, "w", encoding="utf-8") as file:
        json.dump(data, file, indent=4)


def add_workout():

    data = load_progress()

    data["workouts_completed"] = int(data.get("workouts_completed", 0)) + 1

    save_progress(data)

    return data["workouts_completed"]


def get_workouts():

    return int(load_progress().get("workouts_completed", 0))
