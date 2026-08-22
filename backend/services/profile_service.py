# services/profile_service.py

"""Read and update the JSON user profile.

Storage stays exactly as it was (data/users/user_profile.json). This module
only adds validation so the profile can be edited from the UI without
corrupting the values the agents and calculators depend on.
"""

import json
import os
import re

PROFILE_PATH = "data/users/user_profile.json"

FIELDS = [
    "name",
    "age",
    "weight",
    "height",
    "goal",
    "diet_type",
    "activity_level",
]

DEFAULT_PROFILE = {field: None for field in FIELDS}

# field -> (min, max) for the numeric fields
NUMERIC_RANGES = {
    "age": (1, 120),
    "weight": (20, 400),
    "height": (50, 260),
}


class ProfileValidationError(ValueError):
    """Raised when a submitted profile value is out of range or unusable."""


def get_profile():

    if not os.path.exists(PROFILE_PATH):

        os.makedirs(os.path.dirname(PROFILE_PATH), exist_ok=True)

        with open(PROFILE_PATH, "w") as f:
            json.dump(DEFAULT_PROFILE, f, indent=4)

        return dict(DEFAULT_PROFILE)

    try:
        with open(PROFILE_PATH, "r") as f:
            stored = json.load(f)
    except (json.JSONDecodeError, OSError):
        # A corrupted profile must not take the API down.
        return dict(DEFAULT_PROFILE)

    profile = dict(DEFAULT_PROFILE)
    profile.update(stored or {})

    return profile


def _clean_number(field, value):
    """Coerce a submitted value to a number inside its allowed range."""

    if value is None or str(value).strip() == "":
        return None

    match = re.search(r"\d+(?:\.\d+)?", str(value))

    if not match:
        raise ProfileValidationError(
            f"{field.capitalize()} must be a number."
        )

    number = float(match.group())

    low, high = NUMERIC_RANGES[field]

    if not low <= number <= high:
        raise ProfileValidationError(
            f"{field.capitalize()} must be between {low} and {high}."
        )

    return int(number) if number.is_integer() else number


def _clean_text(field, value, max_length=60):

    if value is None:
        return None

    text = str(value).strip()

    if not text:
        return None

    if len(text) > max_length:
        raise ProfileValidationError(
            f"{field.replace('_', ' ').capitalize()} is too long."
        )

    return text


def update_profile(updates):
    """Merge validated updates into the stored profile and return it.

    Only known fields are accepted. Fields left out are preserved.
    """

    profile = get_profile()

    for field, value in (updates or {}).items():

        if field not in FIELDS:
            continue

        if field in NUMERIC_RANGES:
            profile[field] = _clean_number(field, value)
        else:
            profile[field] = _clean_text(field, value)

    os.makedirs(os.path.dirname(PROFILE_PATH), exist_ok=True)

    with open(PROFILE_PATH, "w") as f:
        json.dump(profile, f, indent=4)

    return profile


def profile_metrics():
    """Derived health numbers from the stored profile.

    Returns None for any metric whose inputs are missing, so the UI can show a
    placeholder rather than NaN. No values are invented.
    """

    profile = get_profile()

    def number(field):
        value = profile.get(field)
        if value is None:
            return None
        match = re.search(r"\d+(?:\.\d+)?", str(value))
        return float(match.group()) if match else None

    weight = number("weight")
    height = number("height")

    bmi = None
    bmi_category = None

    if weight and height:
        from utils.health_calculator import calculate_bmi

        bmi = calculate_bmi(weight, height)

        if bmi < 18.5:
            bmi_category = "Underweight"
        elif bmi < 25:
            bmi_category = "Healthy"
        elif bmi < 30:
            bmi_category = "Overweight"
        else:
            bmi_category = "Obese"

    protein = None
    maintenance = None
    fat_loss = None

    if weight:
        from utils.health_calculator import (
            protein_requirement,
            fat_loss_calories,
        )

        protein = protein_requirement(weight)
        maintenance, fat_loss = fat_loss_calories(weight)

    return {
        "bmi": bmi,
        "bmi_category": bmi_category,
        "protein_target": protein,
        "maintenance_calories": maintenance,
        "fat_loss_calories": fat_loss,
    }
