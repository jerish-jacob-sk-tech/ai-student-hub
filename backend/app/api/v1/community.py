from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.auth import AuthenticatedUser, get_current_user
from app.core.supabase import get_supabase_user_client
from app.schemas.community import CommentCreate, PostCreate, PostUpdate, ReportCreate

router = APIRouter(prefix="/community", tags=["community"])

DEFAULT_CATEGORIES = [
    "General",
    "Data Structures & Algorithms",
    "DBMS",
    "Operating Systems",
    "Computer Networks",
    "AI & Machine Learning",
    "Web Development",
    "Placement Prep",
]


def _get_author_info(user: AuthenticatedUser) -> tuple[str, str]:
    meta = user.user_metadata or {}
    name = str(meta.get("full_name") or user.email.split("@")[0] or "Student").strip()
    dept = str(meta.get("department") or "").strip()
    return name, dept


@router.get("/categories")
def list_categories() -> list[str]:
    return DEFAULT_CATEGORIES


@router.get("/posts")
def list_posts(
    category: str | None = Query(default=None),
    search: str | None = Query(default=None),
    sort: str = Query(default="newest"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    query = client.table("community_posts").select("*")
    if category and category != "All":
        query = query.eq("category", category)

    order_col = "likes_count" if sort == "popular" else "created_at"
    try:
        res = query.order(order_col, desc=True).limit(50).execute()
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to load community posts. Ensure migration 005_community_forum.sql has been run in Supabase. ({exc})",
        ) from exc
    posts = res.data or []

    if search and search.strip():
        needle = search.strip().lower()
        posts = [
            p
            for p in posts
            if needle in str(p.get("title") or "").lower()
            or needle in str(p.get("description") or "").lower()
        ]

    # Attach current user's liked status and ownership flag (never expose emails/private info)
    liked_ids: set[str] = set()
    try:
        likes_res = (
            client.table("community_likes")
            .select("post_id")
            .eq("user_id", current_user.id)
            .execute()
        )
        liked_ids = {str(r["post_id"]) for r in (likes_res.data or [])}
    except Exception:
        pass

    for post in posts:
        post["liked_by_me"] = str(post.get("id")) in liked_ids
        post["is_owner"] = str(post.get("user_id")) == current_user.id

    return posts


@router.post("/posts", status_code=status.HTTP_201_CREATED)
def create_post(
    payload: PostCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    author_name, author_dept = _get_author_info(current_user)
    row = {
        "user_id": current_user.id,
        "author_name": author_name,
        "author_department": author_dept,
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "category": payload.category.strip(),
        "likes_count": 0,
        "comments_count": 0,
    }
    res = client.table("community_posts").insert(row).execute()
    created = (res.data or [row])[0]
    created["liked_by_me"] = False
    created["is_owner"] = True
    return created


@router.patch("/posts/{post_id}")
def update_post(
    post_id: str,
    payload: PostUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    updates = {k: v.strip() if isinstance(v, str) else v for k, v in payload.model_dump(exclude_unset=True).items()}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided for update.")
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("community_posts")
        .update(updates)
        .eq("id", post_id)
        .eq("user_id", current_user.id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Post not found or permission denied.")
    updated = res.data[0]
    updated["is_owner"] = True
    return updated


@router.delete("/posts/{post_id}")
def delete_post(
    post_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("community_posts").delete().eq("id", post_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": post_id}


@router.post("/posts/{post_id}/like")
def toggle_like(
    post_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    existing = (
        client.table("community_likes")
        .select("id")
        .eq("post_id", post_id)
        .eq("user_id", current_user.id)
        .maybe_single()
        .execute()
    )

    if existing.data:
        client.table("community_likes").delete().eq("post_id", post_id).eq("user_id", current_user.id).execute()
        liked = False
    else:
        client.table("community_likes").insert({"post_id": post_id, "user_id": current_user.id}).execute()
        liked = True

    count_res = (
        client.table("community_likes")
        .select("id", count="exact")
        .eq("post_id", post_id)
        .limit(0)
        .execute()
    )
    likes_count = int(count_res.count or 0)
    try:
        client.table("community_posts").update({"likes_count": likes_count}).eq("id", post_id).execute()
    except Exception:
        pass

    return {"post_id": post_id, "liked": liked, "likes_count": likes_count}


@router.get("/posts/{post_id}/comments")
def list_comments(
    post_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> list[dict[str, Any]]:
    client = get_supabase_user_client(current_user.access_token)
    res = (
        client.table("community_comments")
        .select("*")
        .eq("post_id", post_id)
        .order("created_at")
        .execute()
    )
    comments = res.data or []
    for c in comments:
        c["is_owner"] = str(c.get("user_id")) == current_user.id
    return comments


@router.post("/posts/{post_id}/comments", status_code=status.HTTP_201_CREATED)
def create_comment(
    post_id: str,
    payload: CommentCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    author_name, _ = _get_author_info(current_user)
    row = {
        "post_id": post_id,
        "user_id": current_user.id,
        "parent_id": payload.parent_id,
        "author_name": author_name,
        "content": payload.content.strip(),
    }
    res = client.table("community_comments").insert(row).execute()
    created = (res.data or [row])[0]
    created["is_owner"] = True
    return created


@router.delete("/comments/{comment_id}")
def delete_comment(
    comment_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, str]:
    client = get_supabase_user_client(current_user.access_token)
    client.table("community_comments").delete().eq("id", comment_id).eq("user_id", current_user.id).execute()
    return {"status": "deleted", "id": comment_id}


@router.post("/posts/{post_id}/report", status_code=status.HTTP_201_CREATED)
def report_post(
    post_id: str,
    payload: ReportCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> dict[str, Any]:
    client = get_supabase_user_client(current_user.access_token)
    row = {
        "post_id": post_id,
        "reporter_id": current_user.id,
        "reason": payload.reason.strip(),
        "status": "open",
    }
    res = client.table("community_reports").insert(row).execute()
    return {"status": "reported", "report": (res.data or [row])[0]}
