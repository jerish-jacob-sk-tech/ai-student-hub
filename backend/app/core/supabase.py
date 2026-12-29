from fastapi import HTTPException, status
from supabase import Client, create_client

from app.core.config import get_settings


def _require_supabase_anon_config() -> tuple[str, str]:
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase URL and Anon Key are not configured on the server.",
        )
    return settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY


def get_supabase_anon_client() -> Client:
    """Create a Supabase client using the public anon key."""
    url, anon_key = _require_supabase_anon_config()
    return create_client(url, anon_key)


def get_supabase_user_client(access_token: str) -> Client:
    """Create a Supabase client scoped to the authenticated user's JWT so RLS is enforced."""
    url, anon_key = _require_supabase_anon_config()
    client = create_client(url, anon_key)
    client.postgrest.auth(access_token)
    client.options.headers["Authorization"] = f"Bearer {access_token}"
    if hasattr(client.storage, "_client") and hasattr(client.storage._client, "headers"):
        client.storage._client.headers["Authorization"] = f"Bearer {access_token}"
    return client


def get_supabase_admin_client() -> Client:
    """Create a privileged Supabase client using the service role key (backend-only)."""
    settings = get_settings()
    if not settings.SUPABASE_URL or not settings.SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase service role key is not configured on the server.",
        )
    return create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
