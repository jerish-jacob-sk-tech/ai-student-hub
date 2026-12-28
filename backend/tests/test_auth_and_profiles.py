from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_auth_me_requires_token():
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401


def test_profiles_me_requires_token():
    response = client.get("/api/v1/profiles/me")
    assert response.status_code == 401


def test_auth_me_rejects_invalid_token():
    mock_supabase = MagicMock()
    mock_supabase.auth.get_user.side_effect = Exception("Invalid JWT")

    with patch("app.core.auth.get_supabase_anon_client", return_value=mock_supabase):
        response = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": "Bearer invalid-token"},
        )

    assert response.status_code == 401
    assert "Invalid or expired" in response.json()["detail"]


def test_auth_me_returns_authenticated_user():
    mock_user = SimpleNamespace(
        id="11111111-1111-1111-1111-111111111111",
        email="student@college.edu",
        user_metadata={"full_name": "Aarav Sharma", "department": "CSE", "college": "ABC Tech"},
    )
    mock_supabase = MagicMock()
    mock_supabase.auth.get_user.return_value = SimpleNamespace(user=mock_user)

    with patch("app.core.auth.get_supabase_anon_client", return_value=mock_supabase):
        response = client.get(
            "/api/v1/auth/me",
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    data = response.json()
    assert data["id"] == "11111111-1111-1111-1111-111111111111"
    assert data["email"] == "student@college.edu"
    assert data["user_metadata"]["department"] == "CSE"


def test_get_my_profile_uses_rls_user_client():
    mock_user = SimpleNamespace(
        id="11111111-1111-1111-1111-111111111111",
        email="student@college.edu",
        user_metadata={},
    )
    mock_auth_client = MagicMock()
    mock_auth_client.auth.get_user.return_value = SimpleNamespace(user=mock_user)

    mock_user_client = MagicMock()
    (
        mock_user_client.table.return_value.select.return_value.eq.return_value.maybe_single.return_value.execute.return_value
    ) = SimpleNamespace(
        data={
            "id": "11111111-1111-1111-1111-111111111111",
            "full_name": "Aarav Sharma",
            "email": "student@college.edu",
            "department": "CSE",
            "college": "ABC Tech",
            "avatar_url": "",
            "created_at": "2026-12-28T10:00:00Z",
        }
    )

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=mock_auth_client),
        patch("app.api.v1.profiles.get_supabase_user_client", return_value=mock_user_client) as user_client_factory,
    ):
        response = client.get(
            "/api/v1/profiles/me",
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    user_client_factory.assert_called_once_with("valid-jwt")
    data = response.json()
    assert data["full_name"] == "Aarav Sharma"
    assert data["college"] == "ABC Tech"


def test_update_my_profile_rejects_empty_payload():
    mock_user = SimpleNamespace(
        id="11111111-1111-1111-1111-111111111111",
        email="student@college.edu",
        user_metadata={},
    )
    mock_auth_client = MagicMock()
    mock_auth_client.auth.get_user.return_value = SimpleNamespace(user=mock_user)

    with patch("app.core.auth.get_supabase_anon_client", return_value=mock_auth_client):
        response = client.patch(
            "/api/v1/profiles/me",
            json={},
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 400
    assert "No profile fields" in response.json()["detail"]


def test_update_my_profile_succeeds():
    mock_user = SimpleNamespace(
        id="11111111-1111-1111-1111-111111111111",
        email="student@college.edu",
        user_metadata={},
    )
    mock_auth_client = MagicMock()
    mock_auth_client.auth.get_user.return_value = SimpleNamespace(user=mock_user)

    mock_user_client = MagicMock()
    mock_user_client.table.return_value.update.return_value.eq.return_value.execute.return_value = SimpleNamespace(
        data=[
            {
                "id": "11111111-1111-1111-1111-111111111111",
                "full_name": "Aarav S.",
                "email": "student@college.edu",
                "department": "AI & DS",
                "college": "ABC Tech",
                "avatar_url": "https://example.com/avatar.png",
                "created_at": "2026-12-28T10:00:00Z",
            }
        ]
    )

    with (
        patch("app.core.auth.get_supabase_anon_client", return_value=mock_auth_client),
        patch("app.api.v1.profiles.get_supabase_user_client", return_value=mock_user_client),
    ):
        response = client.patch(
            "/api/v1/profiles/me",
            json={"full_name": "Aarav S.", "department": "AI & DS"},
            headers={"Authorization": "Bearer valid-jwt"},
        )

    assert response.status_code == 200
    assert response.json()["department"] == "AI & DS"
