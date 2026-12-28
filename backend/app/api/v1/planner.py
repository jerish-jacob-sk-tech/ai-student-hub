from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from google.genai import types

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.config import get_settings
from app.core.supabase import get_supabase_user_client
from app.schemas.planner import (
    AssignmentCreate,
    AssignmentUpdate,
    ExamCreate,
    ExamUpdate,
    NotificationReadUpdate,
    ScheduleGenerateRequest,
    StudySessionCreate,
    StudySessionUpdate,
    TimetableCreate,
)
from app.services.rag import get_gemini_client

router = APIRouter(prefix="/planner", tags=["planner"])


def _generate_text_with_gemini(prompt: str, system_instruction: str) -> str:
    settings = get_settings()
    client = get_gemini_client()
    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(system_instruction=system_instruction),
    )
    text = (getattr(response, "text", None) or "").strip()
    if not text:
        raise ValueError("Gemini returned an empty schedule.")
    return text


# ---------- STUDY PLANS & SESSIONS ----------
@router.get("/sessions")
def list_sessions(current_user: AuthenticatedUser = Depends(get_current_user)) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("study_sessions")
        .select("*")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .execute()
    )
    return res.data or []


@router.post("/sessions", status_code=status.HTTP_201_CREATED)
def create_session(
    payload: StudySessionCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    row = {**payload.model_dump(), "user_id": current_user.id, "completed": False}
    res = client.table("study_sessions").insert(row).execute()
    return (res.data or [row])[0]


@router.patch("/sessions/{session_id}")
def update_session(
    session_id: str,
    payload: StudySessionUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided.")
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("study_sessions")
        .update(updates)
        .eq("id", session_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Study session not found.")
    return res.data[0]


@router.delete("/sessions/{session_id}")
def delete_session(
    session_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("study_sessions").delete().eq("id", session_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": session_id}


@router.get("/plans")
def list_plans(current_user: AuthenticatedUser = Depends(get_current_user)) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("study_plans")
        .select("*")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .limit(10)
        .execute()
    )
    return res.data or []


@router.post("/plans/generate", status_code=status.HTTP_201_CREATED)
def generate_study_plan(
    payload: ScheduleGenerateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    prompt = (
        f"Create a realistic, well-structured {payload.plan_type} study schedule.\n"
        f"Subjects: {', '.join(payload.subjects)}\n"
        f"Goal: {payload.goal or 'Balanced exam preparation'}\n"
        f"Available time: {payload.hours_per_day} hours per day.\n"
        "Include short breaks and clear action items for each session."
    )
    try:
        ai_schedule = _generate_text_with_gemini(
            prompt,
            "You are a supportive academic coach who designs practical study schedules.",
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to generate study schedule: {exc}") from exc

    client = get_supabase_user_client(current_user.access_token)
    row = {
        "user_id": current_user.id,
        "title": payload.title,
        "plan_type": payload.plan_type,
        "goal": payload.goal,
        "ai_schedule": ai_schedule,
        "start_date": str(date.today()),
    }
    res = client.table("study_plans").insert(row).execute()
    return (res.data or [row])[0]


# ---------- COLLEGE TIMETABLE ----------
@router.get("/timetable")
def list_timetable(current_user: AuthenticatedUser = Depends(get_current_user)) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("timetables")
        .select("*")
        .eq("user_id", current_user.id)
        .order("start_time")
        .execute()
    )
    return res.data or []


@router.post("/timetable", status_code=status.HTTP_201_CREATED)
def create_timetable_entry(
    payload: TimetableCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    row = {**payload.model_dump(), "user_id": current_user.id}
    res = client.table("timetables").insert(row).execute()
    return (res.data or [row])[0]


@router.delete("/timetable/{entry_id}")
def delete_timetable_entry(
    entry_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("timetables").delete().eq("id", entry_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": entry_id}


# ---------- ASSIGNMENTS ----------
@router.get("/assignments")
def list_assignments(current_user: AuthenticatedUser = Depends(get_current_user)) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("assignments")
        .select("*")
        .eq("user_id", current_user.id)
        .order("due_date")
        .execute()
    )
    today = str(date.today())
    rows = res.data or []
    for item in rows:
        if item.get("status") == "pending" and str(item.get("due_date") or "") < today:
            item["status"] = "overdue"
    return rows


@router.post("/assignments", status_code=status.HTTP_201_CREATED)
def create_assignment(
    payload: AssignmentCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    row = {**payload.model_dump(), "user_id": current_user.id}
    res = client.table("assignments").insert(row).execute()
    created = (res.data or [row])[0]
    # Also create an in-app reminder notification
    try:
        client.table("notifications").insert(
            {
                "user_id": current_user.id,
                "title": f"Assignment added: {payload.title}",
                "message": f"{payload.subject} — Due on {payload.due_date}",
                "category": "assignment",
                "is_read": False,
            }
        ).execute()
    except Exception:
        pass
    return created


@router.patch("/assignments/{assignment_id}")
def update_assignment(
    assignment_id: str,
    payload: AssignmentUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided.")
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("assignments")
        .update(updates)
        .eq("id", assignment_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Assignment not found.")
    return res.data[0]


@router.delete("/assignments/{assignment_id}")
def delete_assignment(
    assignment_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("assignments").delete().eq("id", assignment_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": assignment_id}


# ---------- EXAMINATIONS ----------
@router.get("/exams")
def list_exams(current_user: AuthenticatedUser = Depends(get_current_user)) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("examinations")
        .select("*")
        .eq("user_id", current_user.id)
        .order("exam_date")
        .execute()
    )
    return res.data or []


@router.post("/exams", status_code=status.HTTP_201_CREATED)
def create_exam(
    payload: ExamCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    row = {**payload.model_dump(), "user_id": current_user.id, "revision_schedule": ""}
    res = client.table("examinations").insert(row).execute()
    return (res.data or [row])[0]


@router.patch("/exams/{exam_id}")
def update_exam(
    exam_id: str,
    payload: ExamUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided.")
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("examinations")
        .update(updates)
        .eq("id", exam_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Examination not found.")
    return res.data[0]


@router.post("/exams/{exam_id}/revision")
def generate_exam_revision(
    exam_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("examinations")
        .select("*")
        .eq("id", exam_id)
        .eq("user_id", current_user.id)
        .maybe_single()
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Examination not found.")
    exam = res.data
    prompt = (
        f"Create a concise day-by-day revision schedule for the upcoming exam.\n"
        f"Subject: {exam['subject']}\nExam Date: {exam['exam_date']}\n"
        f"Today: {date.today()}\nSyllabus topics: {exam.get('syllabus_topics') or 'Full syllabus'}\n"
        f"Current completion: {exam.get('completed_percent', 0)}%"
    )
    try:
        schedule = _generate_text_with_gemini(
            prompt,
            "You create focused, practical exam revision plans for students.",
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to generate revision plan: {exc}") from exc

    updated = (
        client.table("examinations")
        .update({"revision_schedule": schedule})
        .eq("id", exam_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    return (updated.data or [{**exam, "revision_schedule": schedule}])[0]


@router.delete("/exams/{exam_id}")
def delete_exam(
    exam_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("examinations").delete().eq("id", exam_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": exam_id}


# ---------- IN-APP NOTIFICATIONS ----------
@router.get("/notifications")
def list_notifications(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("notifications")
        .select("*")
        .eq("user_id", current_user.id)
        .order("created_at", desc=True)
        .limit(20)
        .execute()
    )
    return res.data or []


@router.patch("/notifications/{notification_id}")
def mark_notification_read(
    notification_id: str,
    payload: NotificationReadUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("notifications")
        .update({"is_read": payload.is_read})
        .eq("id", notification_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Notification not found.")
    return res.data[0]
