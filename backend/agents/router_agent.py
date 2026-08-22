"""AURA AI query router.

A deterministic cascade runs first (memory capture, profile recall, health
calculators, progress tracking). Anything it does not answer is enriched with
knowledge-base context and dispatched to one of four Gemini agents.

`route_detailed` returns the structured result used by the API so the UI can
show which agent answered. `route_query` is kept as the original string-only
interface used by the voice entrypoints.
"""

import re

from rag.rag_pipeline import search_knowledge

from agents.diet_agent import handle_diet_query
from agents.fitness_agent import handle_fitness_query
from agents.health_agent import handle_health_query
from agents.life_coach_agent import handle_life_coach_query

from memory.user_memory import (
    save_name,
    get_name,
    save_age,
    get_age,
    save_weight,
    get_weight,
    save_height,
    get_height,
    save_goal,
    get_goal,
    save_diet_type,
    get_diet_type,
    save_activity_level,
    get_activity_level,
    get_profile
)
from utils.health_calculator import (
    calculate_bmi,
    fat_loss_calories,
    protein_requirement
)

from memory.progress_memory import (
    add_workout,
    get_workouts
)


# Agent identity shown in the UI. label is what the badge renders.
AGENTS = {
    "memory":     {"label": "Memory",            "icon": "\U0001F9E0"},
    "calculator": {"label": "Health Calculator", "icon": "\U0001F4CA"},
    "progress":   {"label": "Progress Tracker",  "icon": "\U0001F4C8"},
    "diet":       {"label": "Diet Expert",       "icon": "\U0001F957"},
    "fitness":    {"label": "Fitness Coach",     "icon": "\U0001F3CB"},
    "health":     {"label": "Health Expert",     "icon": "\U0001FA7A"},
    "life_coach": {"label": "Life Coach",        "icon": "\U0001F9D8"},
}

DIET_KEYWORDS = [
    "diet", "nutrition", "food", "meal", "protein", "weight loss"
]

FITNESS_KEYWORDS = [
    "gym", "fitness", "exercise", "workout", "muscle", "training"
]

HEALTH_KEYWORDS = [
    "health", "fever", "headache", "cold", "pain", "symptom"
]


def _result(agent, response, rag_used=False):

    return {
        "agent": agent,
        "agent_label": AGENTS[agent]["label"],
        "agent_icon": AGENTS[agent]["icon"],
        "response": (response or "").strip(),
        "rag_used": rag_used,
    }


def _to_number(value):
    """Pull the first number out of a stored profile value. None if absent."""

    if value is None:
        return None

    match = re.search(r"\d+(?:\.\d+)?", str(value))

    return float(match.group()) if match else None


def route_detailed(query):
    """Route a query and return {agent, agent_label, response, rag_used}."""

    query = (query or "").strip()

    if not query:
        return _result(
            "life_coach",
            "I did not catch that. Could you say it again?"
        )

    query_lower = query.lower()

    # ----------------------------
    # NAME MEMORY
    # ----------------------------

    if "my name is" in query_lower:

        match = re.search(
            r"my name is\s+([a-zA-Z]+)",
            query,
            re.IGNORECASE
        )

        if match:

            name = match.group(1)

            save_name(name)

            return _result(
                "memory",
                "Nice to meet you " + name + ". I will remember your name."
            )

    if "what is my name" in query_lower:

        return _result("memory", f"Your name is {get_name()}")

    # ----------------------------
    # AGE MEMORY
    # ----------------------------

    if "years old" in query_lower:

        match = re.search(
            r"(\d+)\s*years old",
            query_lower
        )

        if match:

            age = match.group(1)

            save_age(age)

            return _result("memory", f"Got it. Your age is {age}")

    if "what is my age" in query_lower:

        return _result("memory", f"Your age is {get_age()}")

    # ----------------------------
    # WEIGHT MEMORY
    # ----------------------------

    if "my weight is" in query_lower:

        match = re.search(
            r"(\d+)\s*kg",
            query_lower
        )

        if match:

            weight = match.group(1)

            save_weight(weight)

            return _result("memory", f"Got it. Your weight is {weight} kg")

    if "what is my weight" in query_lower:

        return _result("memory", f"Your weight is {get_weight()}")

    # ----------------------------
    # HEIGHT MEMORY
    # ----------------------------

    if "my height is" in query_lower:

        height = query.split("is")[-1].strip()

        save_height(height)

        return _result("memory", f"Height saved: {height}")

    if "what is my height" in query_lower:

        return _result("memory", f"Your height is {get_height()}")

    # ----------------------------
    # GOAL MEMORY
    # ----------------------------

    if (
        "my goal is" in query_lower
        or "i want to lose" in query_lower
        or "i want to loose" in query_lower
    ):

        match = re.search(
            r"(\d+)\s*kg",
            query_lower
        )

        if match:

            goal = f"Lose {match.group(1)} kg"

            save_goal(goal)

            return _result("memory", f"Goal saved: {goal}")

    if "what is my goal" in query_lower:

        return _result("memory", f"Your goal is {get_goal()}")

    # ----------------------------
    # DIET TYPE MEMORY
    # ----------------------------

    if "i am vegetarian" in query_lower:

        save_diet_type("Vegetarian")

        return _result("memory", "Diet type saved: Vegetarian")

    if "i am non vegetarian" in query_lower:

        save_diet_type("Non-Vegetarian")

        return _result("memory", "Diet type saved: Non-Vegetarian")

    if "what is my diet type" in query_lower:

        return _result("memory", f"Your diet type is {get_diet_type()}")

    # ----------------------------
    # ACTIVITY LEVEL MEMORY
    # ----------------------------

    if "i am moderately active" in query_lower:

        save_activity_level("Moderately Active")

        return _result("memory", "Activity level saved: Moderately Active")

    if "i am active" in query_lower:

        save_activity_level("Active")

        return _result("memory", "Activity level saved: Active")

    if "what is my activity level" in query_lower:

        return _result(
            "memory",
            f"Your activity level is {get_activity_level()}"
        )

    # ----------------------------
    # PROFILE SUMMARY
    # ----------------------------

    if (
        "what do you know about me" in query_lower
        or "show my profile" in query_lower
    ):

        profile = get_profile()

        summary = "\n".join([
            "Name: {}".format(profile.get("name")),
            "Age: {}".format(profile.get("age")),
            "Weight: {}".format(profile.get("weight")),
            "Height: {}".format(profile.get("height")),
            "Goal: {}".format(profile.get("goal")),
            "Diet Type: {}".format(profile.get("diet_type")),
            "Activity Level: {}".format(profile.get("activity_level")),
        ])

        return _result("memory", summary)

    # ----------------------------
    # HEALTH CALCULATORS
    # ----------------------------

    if "calculate my bmi" in query_lower:

        weight_value = _to_number(get_weight())
        height_value = _to_number(get_height())

        if not weight_value or not height_value:
            return _result(
                "calculator",
                "Please save your weight and height first, "
                "or set them on the Profile page."
            )

        bmi = calculate_bmi(weight_value, height_value)

        return _result("calculator", f"Your BMI is {bmi}")

    if "calculate my calories" in query_lower:

        weight_value = _to_number(get_weight())

        if not weight_value:
            return _result(
                "calculator",
                "Please save your weight first, "
                "or set it on the Profile page."
            )

        maintenance, fat_loss = fat_loss_calories(weight_value)

        return _result(
            "calculator",
            f"Maintenance Calories: {maintenance}\n\n"
            f"Fat Loss Calories: {fat_loss}"
        )

    if "protein requirement" in query_lower:

        weight_value = _to_number(get_weight())

        if not weight_value:
            return _result(
                "calculator",
                "Please save your weight first, "
                "or set it on the Profile page."
            )

        protein = protein_requirement(weight_value)

        return _result(
            "calculator",
            f"Daily Protein Target:\n\n{protein} grams"
        )

    # ----------------------------
    # PROGRESS TRACKER
    # ----------------------------

    if "i completed my workout" in query_lower:

        total = add_workout()

        return _result(
            "progress",
            "Workout logged successfully.\n\n"
            f"Total Workouts Completed: {total}"
        )

    if "show my progress" in query_lower:

        profile = get_profile()

        workouts = get_workouts()

        return _result(
            "progress",
            "Name: {}\nGoal: {}\n\nWorkouts Completed: {}".format(
                profile.get("name"),
                profile.get("goal"),
                workouts
            )
        )

    # ----------------------------
    # RAG KNOWLEDGE SEARCH
    # ----------------------------

    knowledge = search_knowledge(query)

    rag_used = bool(knowledge)

    if rag_used:
        enhanced_query = (
            "Knowledge Base Context:\n\n"
            f"{knowledge}\n\n"
            "User Question:\n\n"
            f"{query}"
        )
    else:
        enhanced_query = query

    # ----------------------------
    # AGENT ROUTING
    # ----------------------------

    if any(word in query_lower for word in DIET_KEYWORDS):

        return _result(
            "diet",
            handle_diet_query(enhanced_query),
            rag_used
        )

    if any(word in query_lower for word in FITNESS_KEYWORDS):

        return _result(
            "fitness",
            handle_fitness_query(enhanced_query),
            rag_used
        )

    if any(word in query_lower for word in HEALTH_KEYWORDS):

        return _result(
            "health",
            handle_health_query(enhanced_query),
            rag_used
        )

    return _result(
        "life_coach",
        handle_life_coach_query(enhanced_query),
        rag_used
    )


def route_query(query):
    """Original string interface, kept for the voice entrypoints."""

    result = route_detailed(query)

    header = "{} {}".format(
        result["agent_icon"],
        result["agent_label"].upper()
    )

    return "{}\n\n{}".format(header, result["response"])
