from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.supabase import get_supabase_user_client
from app.schemas.notifications import NotificationUpdate, UserPreferencesUpdate

router = APIRouter(prefix="/notifications", tags=["notifications"])

DEFAULT_PREFERENCES = {
    "notify_assignments": True,
    "notify_exams": True,
    "notify_study": True,
    "notify_community": True,
    "show_community_on_dashboard": True,
    "show_upcoming_on_dashboard": True,
}


@router.get("")
def list_notifications_with_count(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    try:
        res = (
            client.table("notifications")
            .select("*")
            .eq("user_id", current_user.id)
            .order("created_at", desc=True)
            .limit(40)
            .execute()
        )
        items = res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to load notifications. Ensure migration 006_notifications_preferences.sql has been run. ({exc})",
        ) from exc

    unread_count = sum(1 for item in items if not item.get("is_read"))
    return {"items": items, "unread_count": unread_count}


@router.post("/read-all")
def mark_all_read(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("notifications").update({"is_read": True}).eq("user_id", current_user.id).eq("is_read", False).execute()
    return {"status": "ok"}


@router.get("/preferences")
def get_preferences(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    try:
        res = (
            client.table("user_preferences")
            .select("*")
            .eq("user_id", current_user.id)
            .maybe_single()
            .execute()
        )
        if res.data:
            return res.data
    except Exception:
        pass
    return {"user_id": current_user.id, **DEFAULT_PREFERENCES}


@router.patch("/preferences")
def update_preferences(
    payload: UserPreferencesUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No preferences provided.")
    client = get_supabase_user_client(current_user.access_token)
    row = {"user_id": current_user.id, **DEFAULT_PREFERENCES, **updates}
    res = client.table("user_preferences").upsert(row, on_conflict="user_id").execute()
    return (res.data or [row])[0]


@router.patch("/{notification_id}")
def update_notification(
    notification_id: str,
    payload: NotificationUpdate,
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


@router.delete("/{notification_id}")
def delete_notification(
    notification_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("notifications").delete().eq("id", notification_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": notification_id}
