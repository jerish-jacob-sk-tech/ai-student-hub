from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.supabase import get_supabase_user_client
from app.schemas.courses import CourseCreate, CourseUpdate

router = APIRouter(prefix="/courses", tags=["courses"])


@router.get("")
def list_courses(
    course_type: str | None = Query(default=None),
    semester: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    query = client.table("courses").select("*").eq("user_id", current_user.id)
    if course_type and course_type in ("college", "online"):
        query = query.eq("course_type", course_type)
    if semester and semester != "All":
        query = query.eq("semester", semester)
    try:
        res = query.order("created_at", desc=True).execute()
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to load courses. Ensure migration 007_courses.sql has been run in Supabase. ({exc})",
        ) from exc

    rows = res.data or []
    if search and search.strip():
        needle = search.strip().lower()
        rows = [
            r
            for r in rows
            if needle in str(r.get("title") or "").lower()
            or needle in str(r.get("subject_code") or "").lower()
            or needle in str(r.get("faculty") or "").lower()
        ]
    return rows


@router.post("", status_code=status.HTTP_201_CREATED)
def create_course(
    payload: CourseCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    row = {**payload.model_dump(), "user_id": current_user.id}
    if row["progress_percent"] == 100:
        row["status"] = "completed"
    res = client.table("courses").insert(row).execute()
    return (res.data or [row])[0]


@router.patch("/{course_id}")
def update_course(
    course_id: str,
    payload: CourseUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided for update.")
    if updates.get("progress_percent") == 100:
        updates["status"] = "completed"
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("courses")
        .update(updates)
        .eq("id", course_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Course not found or access denied.")
    return res.data[0]


@router.delete("/{course_id}")
def delete_course(
    course_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("courses").delete().eq("id", course_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": course_id}
