from fastapi import APIRouter, Depends, HTTPException, status

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.supabase import get_supabase_user_client
from app.schemas.profile import ProfileResponse, ProfileUpdate

router = APIRouter(prefix="/profiles", tags=["profiles"])


@router.get("/me", response_model=ProfileResponse)
def get_my_profile(current_user: AuthenticatedUser = Depends(get_current_user)) -> ProfileResponse:
    """Fetch the authenticated student's own profile (enforced by Supabase RLS)."""
    client = get_supabase_user_client(current_user.access_token)
    result = (
        client.table("profiles")
        .select("id, full_name, email, department, college, avatar_url, created_at")
        .eq("id", current_user.id)
        .maybe_single()
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found.",
        )

    return ProfileResponse(**result.data)


@router.patch("/me", response_model=ProfileResponse)
def update_my_profile(
    payload: ProfileUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ProfileResponse:
    """Update the authenticated student's own profile (enforced by Supabase RLS)."""
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No profile fields provided for update.",
        )

    client = get_supabase_user_client(current_user.access_token)
    result = (
        client.table("profiles")
        .update(updates)
        .eq("id", current_user.id)
        .execute()
    )

    if not result.data:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found or update not permitted.",
        )

    return ProfileResponse(**result.data[0])
