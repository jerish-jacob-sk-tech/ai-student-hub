from typing import Any

from fastapi import APIRouter, Depends

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.supabase import get_supabase_user_client

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


def _safe_count(client: Any, table_name: str, user_id: str) -> int:
    """Return the exact row count for the authenticated user, or 0 if unavailable."""
    try:
        result = (
            client.table(table_name)
            .select("id", count="exact")
            .eq("user_id", user_id)
            .limit(0)
            .execute()
        )
        return int(result.count or 0)
    except Exception:
        return 0


def _safe_recent(client: Any, table_name: str, columns: str, user_id: str, limit: int = 5) -> list[dict[str, Any]]:
    """Fetch recent rows for the authenticated user, or an empty list if unavailable."""
    try:
        result = (
            client.table(table_name)
            .select(columns)
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(limit)
            .execute()
        )
        return result.data or []
    except Exception:
        return []


@router.get("/summary")
def get_dashboard_summary(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    """Return real Supabase counts and recent items for the authenticated student."""
    client = get_supabase_user_client(current_user.access_token)
    user_id = current_user.id

    stats = {
        "documents": _safe_count(client, "documents", user_id),
        "notes": _safe_count(client, "study_notes", user_id),
        "conversations": _safe_count(client, "conversations", user_id),
        "tasks": _safe_count(client, "study_tasks", user_id),
        "quizzes": _safe_count(client, "quiz_attempts", user_id),
    }

    recent_documents = _safe_recent(client, "documents", "id, title, created_at", user_id, limit=5)
    upcoming_tasks = _safe_recent(client, "study_tasks", "id, title, due_date, status, created_at", user_id, limit=5)

    recent_activities: list[dict[str, str]] = []
    for doc in recent_documents:
        recent_activities.append(
            {
                "id": str(doc.get("id", "")),
                "type": "document",
                "title": doc.get("title") or "Uploaded study material",
                "timestamp": str(doc.get("created_at") or ""),
            }
        )
    for task in upcoming_tasks[:3]:
        recent_activities.append(
            {
                "id": str(task.get("id", "")),
                "type": "task",
                "title": task.get("title") or "Study task",
                "timestamp": str(task.get("created_at") or ""),
            }
        )

    return {
        "stats": stats,
        "recent_activities": recent_activities[:6],
        "upcoming_assignments": upcoming_tasks,
    }
