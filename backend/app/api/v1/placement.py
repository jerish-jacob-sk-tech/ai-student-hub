from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from google.genai import types

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import get_settings
from app.core.supabase import get_supabase_user_client
from app.schemas.placement import (
    HrNoteUpsert,
    PlacementAttemptCreate,
    PlacementGenerateRequest,
)
from app.services.rag import get_gemini_client
from app.services.study import _extract_json_array

router = APIRouter(prefix="/placement", tags=["placement"])

BANK: list[dict[str, Any]] = [
    {
        "id": "apt-1",
        "category": "aptitude",
        "topic": "Percentage",
        "question": "If a shirt costs ₹500 and is sold at a 20% discount, what is the selling price?",
        "options": ["₹380", "₹400", "₹420", "₹450"],
        "correct_answer": "₹400",
        "explanation": "20% of 500 is 100. Selling price = 500 - 100 = ₹400.",
    },
    {
        "id": "apt-2",
        "category": "aptitude",
        "topic": "Time & Work",
        "question": "A can finish a job in 10 days and B in 15 days. Working together, how many days will they take?",
        "options": ["5 days", "6 days", "7.5 days", "8 days"],
        "correct_answer": "6 days",
        "explanation": "Combined rate = 1/10 + 1/15 = 1/6 per day, so 6 days.",
    },
    {
        "id": "log-1",
        "category": "reasoning",
        "topic": "Number Series",
        "question": "What comes next in the series: 2, 6, 12, 20, 30, ?",
        "options": ["40", "42", "44", "46"],
        "correct_answer": "42",
        "explanation": "Differences increase by 2 (+4, +6, +8, +10, +12). 30 + 12 = 42.",
    },
    {
        "id": "ver-1",
        "category": "verbal",
        "topic": "Grammar",
        "question": "Choose the grammatically correct sentence:",
        "options": [
            "She don't like coffee.",
            "She doesn't likes coffee.",
            "She doesn't like coffee.",
            "She not like coffee.",
        ],
        "correct_answer": "She doesn't like coffee.",
        "explanation": "Third-person singular uses 'doesn't' + base verb 'like'.",
    },
    {
        "id": "tech-1",
        "category": "technical",
        "topic": "DBMS & SQL",
        "question": "Which SQL clause filters grouped rows after aggregation?",
        "options": ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
        "correct_answer": "HAVING",
        "explanation": "HAVING filters groups created by GROUP BY, while WHERE filters rows before grouping.",
    },
    {
        "id": "tech-2",
        "category": "technical",
        "topic": "DSA",
        "question": "What is the average time complexity of binary search on a sorted array?",
        "options": ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
        "correct_answer": "O(log n)",
        "explanation": "Binary search halves the search space at each step.",
    },
]

HR_QUESTIONS: list[dict[str, str]] = [
    {
        "question": "Tell me about yourself.",
        "guidance": "Structure: Current role/degree → key projects or skills → why this role fits your goals.",
    },
    {
        "question": "What is your biggest strength and weakness?",
        "guidance": "Give a real strength with an example, and a genuine weakness you are actively improving.",
    },
    {
        "question": "Describe a challenging project or conflict you resolved.",
        "guidance": "Use the STAR method: Situation, Task, Action, Result.",
    },
    {
        "question": "Why should we hire you?",
        "guidance": "Highlight problem-solving ability, relevant skills, and eagerness to contribute and learn.",
    },
]


@router.get("/questions")
def list_questions(
    category: str = Query(default="all"),
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    if category == "all":
        return BANK
    return [q for q in BANK if q["category"] == category]


@router.get("/hr-questions")
def list_hr_questions(
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, str]]:
    return HR_QUESTIONS


@router.post("/generate")
def generate_questions(
    payload: PlacementGenerateRequest,
    _current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    settings = get_settings()
    client = get_gemini_client()
    prompt = (
        f"Generate {payload.count} placement preparation MCQ questions for category '{payload.category}'"
        f"{f' on topic {payload.topic}' if payload.topic else ''}.\n"
        "Return ONLY a JSON array where each object has: "
        '"question", "options" (4 strings), "correct_answer", "explanation", "topic".'
    )
    try:
        resp = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction="You generate accurate placement MCQ questions as strict JSON arrays.",
            ),
        )
        items = _extract_json_array((getattr(resp, "text", None) or "").strip())
        return [
            {
                "id": f"ai-{i}",
                "category": payload.category,
                "topic": str(it.get("topic") or payload.topic or payload.category),
                "question": str(it.get("question") or ""),
                "options": [str(o) for o in (it.get("options") or [])],
                "correct_answer": str(it.get("correct_answer") or ""),
                "explanation": str(it.get("explanation") or ""),
            }
            for i, it in enumerate(items[: payload.count])
            if it.get("question") and it.get("correct_answer")
        ]
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to generate questions: {exc}") from exc


@router.post("/attempts", status_code=status.HTTP_201_CREATED)
def save_attempt(
    payload: PlacementAttemptCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    pct = round((payload.score / payload.total_questions) * 100, 1)
    client = get_supabase_user_client(current_user.access_token)
    row = {
        "user_id": current_user.id,
        "category": payload.category,
        "score": payload.score,
        "total_questions": payload.total_questions,
        "percentage": pct,
    }
    res = client.table("placement_attempts").insert(row).execute()
    return (res.data or [row])[0]


@router.get("/progress")
def get_progress(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    try:
        res = (
            client.table("placement_attempts")
            .select("*")
            .eq("user_id", current_user.id)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        attempts = res.data or []
    except Exception:
        attempts = []

    total_q = sum(int(a.get("total_questions") or 0) for a in attempts)
    total_correct = sum(int(a.get("score") or 0) for a in attempts)
    avg_pct = round((total_correct / total_q) * 100, 1) if total_q > 0 else 0.0
    return {
        "total_tests": len(attempts),
        "total_questions_attempted": total_q,
        "total_correct": total_correct,
        "average_percentage": avg_pct,
        "recent_attempts": attempts[:10],
    }


@router.get("/hr-notes")
def list_hr_notes(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    try:
        res = (
            client.table("placement_hr_notes")
            .select("*")
            .eq("user_id", current_user.id)
            .execute()
        )
        return res.data or []
    except Exception:
        return []


@router.post("/hr-notes")
def save_hr_note(
    payload: HrNoteUpsert,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    row = {"user_id": current_user.id, "question": payload.question, "answer": payload.answer}
    res = client.table("placement_hr_notes").upsert(row, on_conflict="user_id,question").execute()
    return (res.data or [row])[0]
